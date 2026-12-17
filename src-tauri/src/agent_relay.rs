// SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>
//
// SPDX-License-Identifier: GPL-3.0-or-later

//! The socket relay for agent access.
//!
//! While agent access is switched on, Kanri listens on a Unix socket in its app
//! data folder (`agent.sock`, or `agent-dev.sock` in development builds) that
//! only the user can open. The helper program sends one JSON request per line;
//! the relay passes each to the webview as an `agent://request` event and
//! writes back the matching `agent://reply`, or an error if none arrives in
//! time. It holds no board data: the frontend's agent request handler does the
//! work. The event names and reply shape are shared with `agent/protocol.ts`.

use std::collections::HashMap;
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Value};
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Emitter, Listener, Manager, Runtime};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::{UnixListener, UnixStream};
use tokio::sync::oneshot;

const REQUEST_EVENT: &str = "agent://request";
const REPLY_EVENT: &str = "agent://reply";
const ACCESS_EVENT: &str = "agent://access";

/// How long to wait for the webview, which may be reloading or hidden.
const REPLY_TIMEOUT: Duration = Duration::from_secs(15);

const SOCKET_NAME: &str = if cfg!(debug_assertions) {
    "agent-dev.sock"
} else {
    "agent.sock"
};

type Pending = Arc<Mutex<HashMap<u64, oneshot::Sender<Value>>>>;

struct Running {
    task: JoinHandle<()>,
    path: PathBuf,
}

#[derive(Default)]
pub struct AgentRelay {
    running: Mutex<Option<Running>>,
    pending: Pending,
    next_id: Arc<AtomicU64>,
}

#[derive(Deserialize)]
struct AccessPayload {
    enabled: bool,
}

#[derive(Deserialize)]
struct ReplyPayload {
    id: u64,
    result: Value,
}

#[derive(Deserialize)]
struct SocketRequest {
    id: Value,
    tool: String,
    #[serde(default)]
    arguments: Value,
}

/// Registers the relay. It starts when the webview reports agent access as on.
pub fn init<R: Runtime>(app: &AppHandle<R>) {
    app.manage(AgentRelay::default());

    let handle = app.clone();
    app.listen_any(ACCESS_EVENT, move |event| {
        match serde_json::from_str::<AccessPayload>(event.payload()) {
            Ok(AccessPayload { enabled: true }) => start(&handle),
            Ok(AccessPayload { enabled: false }) => stop(&handle),
            Err(error) => log::warn!("Ignoring a malformed {ACCESS_EVENT} event: {error}"),
        }
    });

    let handle = app.clone();
    app.listen_any(REPLY_EVENT, move |event| {
        let Ok(reply) = serde_json::from_str::<ReplyPayload>(event.payload()) else {
            log::warn!("Ignoring a malformed {REPLY_EVENT} event");
            return;
        };
        let relay = handle.state::<AgentRelay>();
        let waiting = relay.pending.lock().unwrap().remove(&reply.id);
        // Nothing waits when the request already timed out
        if let Some(sender) = waiting {
            let _ = sender.send(reply.result);
        }
    });
}

/// Opens the socket, unless it is already open.
fn start<R: Runtime>(app: &AppHandle<R>) {
    let relay = app.state::<AgentRelay>();
    let mut running = relay.running.lock().unwrap();
    if running.is_some() {
        return;
    }

    let (listener, path) = match bind(app) {
        Ok(bound) => bound,
        Err(error) => {
            log::error!("Could not open the agent access socket: {error}");
            return;
        }
    };
    log::info!("Agent access listening on {}", path.display());

    let handle = app.clone();
    let task = tauri::async_runtime::spawn(async move {
        // Converted here, because tokio sockets need the runtime, which event handlers may not run in
        let listener = match UnixListener::from_std(listener) {
            Ok(listener) => listener,
            Err(error) => {
                log::error!("Could not use the agent access socket: {error}");
                return;
            }
        };
        loop {
            match listener.accept().await {
                Ok((stream, _)) => {
                    let handle = handle.clone();
                    tauri::async_runtime::spawn(serve(handle, stream));
                }
                Err(error) => log::warn!("Agent access socket accept failed: {error}"),
            }
        }
    });
    *running = Some(Running { task, path });
}

/// Closes the socket and removes its file, so agents see Kanri as unreachable.
pub fn stop<R: Runtime>(app: &AppHandle<R>) {
    let relay = app.state::<AgentRelay>();
    let Some(Running { task, path }) = relay.running.lock().unwrap().take() else {
        return;
    };
    task.abort();
    let _ = std::fs::remove_file(&path);
    log::info!("Agent access stopped");
}

/// Binds the socket with owner-only permissions. It is bound under a temporary
/// name and renamed once its permissions are set, so no other user can ever
/// connect to it.
fn bind<R: Runtime>(
    app: &AppHandle<R>,
) -> std::io::Result<(std::os::unix::net::UnixListener, PathBuf)> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| std::io::Error::other(error.to_string()))?;
    std::fs::create_dir_all(&dir)?;

    let path = dir.join(SOCKET_NAME);
    let temporary = dir.join(format!("{SOCKET_NAME}.{}", std::process::id()));
    let _ = std::fs::remove_file(&temporary);

    let listener = std::os::unix::net::UnixListener::bind(&temporary)?;
    listener.set_nonblocking(true)?;
    std::fs::set_permissions(&temporary, std::fs::Permissions::from_mode(0o600))?;
    // Replaces a socket left behind by a crash
    std::fs::rename(&temporary, &path)?;
    Ok((listener, path))
}

/// Answers each request line on one connection, in order.
async fn serve<R: Runtime>(app: AppHandle<R>, stream: UnixStream) {
    let (read, mut write) = stream.into_split();
    let mut lines = BufReader::new(read).lines();

    while let Ok(Some(line)) = lines.next_line().await {
        let reply = relay(&app, &line).await;
        let mut text = reply.to_string();
        text.push('\n');
        if write.write_all(text.as_bytes()).await.is_err() {
            return;
        }
    }
}

/// Passes one request to the webview and waits for its reply.
async fn relay<R: Runtime>(app: &AppHandle<R>, line: &str) -> Value {
    let request: SocketRequest = match serde_json::from_str(line) {
        Ok(request) => request,
        Err(error) => {
            return json!({ "id": null, "error": format!("Kanri couldn't read the request: {error}") })
        }
    };

    let relay = app.state::<AgentRelay>();
    // The relay's own ID, since requests from several helpers can carry the same one
    let id = relay.next_id.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = oneshot::channel();
    relay.pending.lock().unwrap().insert(id, sender);

    let event = json!({ "id": id, "tool": request.tool, "arguments": request.arguments });
    if let Err(error) = app.emit(REQUEST_EVENT, event) {
        relay.pending.lock().unwrap().remove(&id);
        return json!({ "id": request.id, "error": format!("Kanri couldn't pass the request on: {error}") });
    }

    match tokio::time::timeout(REPLY_TIMEOUT, receiver).await {
        Ok(Ok(result)) => json!({ "id": request.id, "result": result }),
        _ => {
            relay.pending.lock().unwrap().remove(&id);
            json!({ "id": request.id, "error": "Kanri didn't answer in time. It may be reloading; retry shortly." })
        }
    }
}
