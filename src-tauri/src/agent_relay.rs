// SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>
//
// SPDX-License-Identifier: GPL-3.0-or-later

//! The relay for agent access.
//!
//! While agent access is switched on, Kanri listens on a Unix socket in its app
//! data folder (`agent.sock`, or `agent-dev.sock` in development builds) that
//! only the user can open, or on Windows on a named pipe
//! (`\\.\pipe\tech.trobonox.kanri.agent`, or `\\.\pipe\tech.trobonox.kanri.agent-dev`
//! in development builds) whose DACL allows only the current user. The helper
//! program sends one JSON request per line; the relay passes each to the
//! webview as an `agent://request` event and writes back the matching
//! `agent://reply`, or an error if none arrives in time. It holds no board
//! data: the frontend's agent request handler does the work. The event names
//! and reply shape are shared with `agent/protocol.ts`.
//!
//! It also reports, as `agent://status`, whether any helper is connected: each
//! helper keeps one idle connection open while its agent runs. While agent
//! access is off, it leaves an off marker holding Kanri's process ID, so the
//! helper can tell "switched off" from "Kanri closed". On Unix the marker is
//! `<socket>.off`; on Windows it is `agent.off` or `agent-dev.off` in the app
//! data folder.

use std::collections::HashMap;
#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Value};
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Emitter, Listener, Manager, Runtime};
use tokio::io::{AsyncBufReadExt, AsyncRead, AsyncWrite, AsyncWriteExt, BufReader};
#[cfg(unix)]
use tokio::net::UnixListener;
use tokio::sync::oneshot;

#[cfg(windows)]
#[path = "agent_pipe_windows.rs"]
mod agent_pipe_windows;

const REQUEST_EVENT: &str = "agent://request";
const REPLY_EVENT: &str = "agent://reply";
const ACCESS_EVENT: &str = "agent://access";
const STATUS_EVENT: &str = "agent://status";

/// How long to wait for the webview, which may be reloading or hidden.
const REPLY_TIMEOUT: Duration = Duration::from_secs(15);

#[cfg(unix)]
const SOCKET_NAME: &str = if cfg!(debug_assertions) {
    "agent-dev.sock"
} else {
    "agent.sock"
};

#[cfg(windows)]
const OFF_MARKER_NAME: &str = if cfg!(debug_assertions) {
    "agent-dev.off"
} else {
    "agent.off"
};

type Pending = Arc<Mutex<HashMap<u64, oneshot::Sender<Value>>>>;

struct Running {
    task: JoinHandle<()>,
    /// One task per open connection, closed with the socket or pipe
    connections: Arc<Mutex<Vec<JoinHandle<()>>>>,
    #[cfg(unix)]
    path: PathBuf,
}

#[derive(Default)]
pub struct AgentRelay {
    running: Mutex<Option<Running>>,
    pending: Pending,
    next_id: Arc<AtomicU64>,
    open_connections: AtomicUsize,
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
    /// The agent's MCP client name, which the webview stores as a comment's author
    #[serde(default)]
    agent: Option<String>,
}

/// Registers the relay. It starts when the webview reports agent access as on.
pub fn init<R: Runtime>(app: &AppHandle<R>) {
    app.manage(AgentRelay::default());

    let handle = app.clone();
    app.listen_any(ACCESS_EVENT, move |event| {
        match serde_json::from_str::<AccessPayload>(event.payload()) {
            Ok(AccessPayload { enabled: true }) => {
                remove_off_marker(&handle);
                start(&handle);
                // Also answers a webview that reloaded and lost track
                emit_status(&handle);
            }
            Ok(AccessPayload { enabled: false }) => {
                stop(&handle);
                write_off_marker(&handle);
            }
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

/// Opens the socket or named pipe, unless it is already open.
fn start<R: Runtime>(app: &AppHandle<R>) {
    let relay = app.state::<AgentRelay>();
    let mut running = relay.running.lock().unwrap();
    if running.is_some() {
        return;
    }

    #[cfg(unix)]
    start_unix(app, &mut running);

    #[cfg(windows)]
    start_windows(app, &mut running);
}

#[cfg(unix)]
fn start_unix<R: Runtime>(app: &AppHandle<R>, running: &mut Option<Running>) {
    let (listener, path) = match bind(app) {
        Ok(bound) => bound,
        Err(error) => {
            log::error!("Could not open the agent access socket: {error}");
            return;
        }
    };
    log::info!("Agent access listening on {}", path.display());

    let handle = app.clone();
    let connections: Arc<Mutex<Vec<JoinHandle<()>>>> = Arc::default();
    let serving = connections.clone();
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
                    let connection = Connection::open(handle.clone());
                    let task = tauri::async_runtime::spawn(serve(connection, stream));
                    let mut serving = serving.lock().unwrap();
                    serving.retain(|task| !task.inner().is_finished());
                    serving.push(task);
                }
                Err(error) => log::warn!("Agent access socket accept failed: {error}"),
            }
        }
    });
    *running = Some(Running {
        task,
        connections,
        path,
    });
}

#[cfg(windows)]
fn start_windows<R: Runtime>(app: &AppHandle<R>, running: &mut Option<Running>) {
    let handle = app.clone();
    let connections: Arc<Mutex<Vec<JoinHandle<()>>>> = Arc::default();
    let serving = connections.clone();
    // Create the pipe on the Tokio runtime. Do not block this caller: `agent://access`
    // is delivered on that same runtime, and waiting here can deadlock a single worker
    // and stalls `stop`.
    let task = tauri::async_runtime::spawn(async move {
        let security = match agent_pipe_windows::PipeSecurity::for_current_user() {
            Ok(security) => security,
            Err(error) => {
                log::error!("Could not open the agent access socket: {error}");
                release_failed_listener(&handle, &serving);
                return;
            }
        };
        let mut server = match agent_pipe_windows::create_server(&security, true) {
            Ok(server) => server,
            Err(error) => {
                log::error!("Could not open the agent access socket: {error}");
                release_failed_listener(&handle, &serving);
                return;
            }
        };
        log::info!(
            "Agent access listening on {}",
            agent_pipe_windows::PIPE_NAME
        );

        loop {
            match server.connect().await {
                Ok(()) => {
                    let connected = server;
                    server = match agent_pipe_windows::create_server(&security, false) {
                        Ok(next) => next,
                        Err(error) => {
                            log::error!(
                                "Could not open the next agent access pipe instance: {error}"
                            );
                            drop(connected);
                            release_failed_listener(&handle, &serving);
                            return;
                        }
                    };
                    let connection = Connection::open(handle.clone());
                    let task = tauri::async_runtime::spawn(serve(connection, connected));
                    let mut serving = serving.lock().unwrap();
                    serving.retain(|task| !task.inner().is_finished());
                    serving.push(task);
                }
                Err(error) => {
                    log::warn!("Agent access pipe connect failed: {error}");
                    server = match agent_pipe_windows::create_server(&security, false) {
                        Ok(next) => next,
                        Err(error) => {
                            log::error!("Could not reopen the agent access pipe: {error}");
                            release_failed_listener(&handle, &serving);
                            return;
                        }
                    };
                }
            }
        }
    });
    *running = Some(Running { task, connections });
}

/// Drops a listener that can no longer accept clients, so a later `start` can retry.
#[cfg(windows)]
fn release_failed_listener<R: Runtime>(
    app: &AppHandle<R>,
    connections: &Arc<Mutex<Vec<JoinHandle<()>>>>,
) {
    let relay = app.state::<AgentRelay>();
    let mut slot = relay.running.lock().unwrap();
    let Some(current) = slot.as_ref() else {
        return;
    };
    if !Arc::ptr_eq(&current.connections, connections) {
        return;
    }
    let running = slot.take().unwrap();
    drop(slot);
    for connection in running.connections.lock().unwrap().drain(..) {
        connection.abort();
    }
}

/// Closes the socket or pipe and its connections. On Unix, also removes the socket file.
fn stop<R: Runtime>(app: &AppHandle<R>) {
    let relay = app.state::<AgentRelay>();
    let Some(running) = relay.running.lock().unwrap().take() else {
        return;
    };
    running.task.abort();
    for connection in running.connections.lock().unwrap().drain(..) {
        connection.abort();
    }
    #[cfg(unix)]
    {
        let _ = std::fs::remove_file(&running.path);
    }
    log::info!("Agent access stopped");
}

/// Called as Kanri quits: removes the socket or pipe and the off marker, so agents see Kanri as closed.
pub fn shutdown<R: Runtime>(app: &AppHandle<R>) {
    stop(app);
    remove_off_marker(app);
}

/// Counts an open connection for as long as it lives, and reports the count's changes.
struct Connection<R: Runtime> {
    app: AppHandle<R>,
}

impl<R: Runtime> Connection<R> {
    fn open(app: AppHandle<R>) -> Self {
        app.state::<AgentRelay>()
            .open_connections
            .fetch_add(1, Ordering::SeqCst);
        emit_status(&app);
        Self { app }
    }
}

impl<R: Runtime> Drop for Connection<R> {
    // Also runs when the connection's task is aborted
    fn drop(&mut self) {
        self.app
            .state::<AgentRelay>()
            .open_connections
            .fetch_sub(1, Ordering::SeqCst);
        emit_status(&self.app);
    }
}

/// Tells the webview whether any helper is connected.
fn emit_status<R: Runtime>(app: &AppHandle<R>) {
    let connected = app
        .state::<AgentRelay>()
        .open_connections
        .load(Ordering::SeqCst)
        > 0;
    if let Err(error) = app.emit(STATUS_EVENT, json!({ "connected": connected })) {
        log::warn!("Could not report the agent connection status: {error}");
    }
}

fn data_dir<R: Runtime>(app: &AppHandle<R>) -> std::io::Result<PathBuf> {
    app.path()
        .app_data_dir()
        .map_err(|error| std::io::Error::other(error.to_string()))
}

fn off_marker<R: Runtime>(app: &AppHandle<R>) -> std::io::Result<PathBuf> {
    #[cfg(unix)]
    {
        Ok(data_dir(app)?.join(format!("{SOCKET_NAME}.off")))
    }
    #[cfg(windows)]
    {
        Ok(data_dir(app)?.join(OFF_MARKER_NAME))
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = app;
        Err(std::io::Error::other(
            "agent access is not supported on this platform",
        ))
    }
}

/// Leaves the marker that tells helpers agent access is off rather than Kanri closed.
fn write_off_marker<R: Runtime>(app: &AppHandle<R>) {
    let written = off_marker(app).and_then(|path| {
        std::fs::create_dir_all(path.parent().unwrap_or(&path))?;
        std::fs::write(&path, std::process::id().to_string())
    });
    if let Err(error) = written {
        log::warn!("Could not mark agent access as off: {error}");
    }
}

fn remove_off_marker<R: Runtime>(app: &AppHandle<R>) {
    if let Ok(path) = off_marker(app) {
        let _ = std::fs::remove_file(path);
    }
}

/// Binds the socket with owner-only permissions. It is bound under a temporary
/// name and renamed once its permissions are set, so no other user can ever
/// connect to it.
#[cfg(unix)]
fn bind<R: Runtime>(
    app: &AppHandle<R>,
) -> std::io::Result<(std::os::unix::net::UnixListener, PathBuf)> {
    let dir = data_dir(app)?;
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
async fn serve<R, S>(connection: Connection<R>, stream: S)
where
    R: Runtime,
    S: AsyncRead + AsyncWrite + Unpin,
{
    let (read, mut write) = tokio::io::split(stream);
    let mut lines = BufReader::new(read).lines();

    while let Ok(Some(line)) = lines.next_line().await {
        let reply = relay(&connection.app, &line).await;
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

    let event = json!({ "id": id, "tool": request.tool, "arguments": request.arguments, "agent": request.agent });
    if let Err(error) = app.emit(REQUEST_EVENT, event) {
        relay.pending.lock().unwrap().remove(&id);
        return json!({ "id": request.id, "error": format!("Kanri couldn't pass the request on: {error}") });
    }

    match tokio::time::timeout(REPLY_TIMEOUT, receiver).await {
        Ok(Ok(result)) => json!({ "id": request.id, "result": result }),
        _ => {
            relay.pending.lock().unwrap().remove(&id);
            // Same text as `messages.timedOut` in agent/protocol.ts
            json!({ "id": request.id, "error": "Kanri didn't answer in time. The change may still have been applied: call kanri_get_card to check before retrying." })
        }
    }
}
