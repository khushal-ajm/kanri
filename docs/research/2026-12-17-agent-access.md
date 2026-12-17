<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Research: letting AI coding agents read and change cards in a running Kanri

Date: 2026-12-17. Clients: Claude Code CLI and Cursor. Fixed constraints: Kanri must be open, and agents read, create and change things but never delete.

Citations are URLs or `file:line` in this repo. **[Inferred]** marks conclusions drawn from sources that the sources do not state outright. **[Unverified]** marks things I could not confirm from a primary source.

## Summary

- **MCP is the right interface.** Both clients configure MCP servers from a JSON file that can live in the repo (`.mcp.json` for Claude Code, `.cursor/mcp.json` for Cursor). Both support stdio and Streamable HTTP. SSE is deprecated in the spec and in Claude Code.
- **Writes have to go through the frontend's Pinia store.** The Rust side owns no board data. The frontend holds all boards in memory and saves the whole array 100 ms after any change (`stores/boards.ts:418-431`). Anything that writes `.kanri.dat` behind Pinia's back gets overwritten. So every agent request has to reach `useBoardsStore()` actions in the webview: Rust relays it over Tauri events, then waits for the reply.
- **Two realistic shapes:** (a) a Streamable HTTP MCP endpoint inside the Kanri Rust process, the Figma desktop pattern; (b) a small stdio MCP program that the client launches, which forwards to a local socket or HTTP port opened by Kanri, the `mcp-obsidian` and `tauri-plugin-mcp` pattern. They mostly differ in what the agent sees when Kanri is closed. (b) can answer "Kanri isn't running", while with (a) Claude Code marks the server as failed and needs a manual reconnect.
- **"No delete" can be enforced in the design.** Don't expose `deleteCard`, `deleteAllColumnCards`, `removeColumn`, `removeBoard` or `removeGlobalTag`, and don't expose whole-array setters such as `reorderCards`, `updateColumn` or `upsertBoard`, which can delete by omission. Leftover data-loss risks: description overwrites, tag/task array replacement, and moving cards.
- **The open card editor creates real concurrency bugs today.** The name field and the description editor copy their value once when they mount (`components/card-editor/Name.vue:40-45`, `components/kanban/KanbanDescriptionEditor.vue:109-128`). If an agent edits a card while the user has it open, the user's blur can silently revert the agent's name, or overwrite its description. If an agent moves an open card to another column, the user's later edits are silently dropped. Prior art (Obsidian Local REST API) uses version tokens (`ifMatch`) for this.
- **Security:** the spec asks local HTTP servers to bind to 127.0.0.1, validate `Origin` (DNS rebinding), and authenticate. For local servers it prefers stdio or an access-restricted IPC channel. Every prior-art project I read uses a random bearer token or owner-only socket.

---

## 1. Protocol

### MCP transports today

- The MCP spec's current revision is **2026-07-28**. It defines two standard transports: stdio and Streamable HTTP. It also allows custom transports, which over a byte stream "SHOULD reuse the stdio framing" (https://modelcontextprotocol.io/specification/latest/basic/transports).
- The old HTTP+SSE transport (2024-11-05) is "Deprecated … New implementations SHOULD NOT adopt it" (https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http, "HTTP+SSE Transport").
- Revision 2026-07-28 removed protocol-level sessions and the GET stream from Streamable HTTP (same page, top note). Long-lived notifications such as `tools/list_changed` now use `subscriptions/listen`.
- In stdio, the client launches the server as a subprocess. The server "MUST NOT write anything to its stdout that is not a valid MCP message" and "SHOULD exit promptly when their standard input is closed". If the server exits unexpectedly the client "SHOULD restart it" (https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio).

### Claude Code

Source: https://code.claude.com/docs/en/mcp

- Transports: `http` (Streamable HTTP, "the recommended option for connecting to remote MCP servers"), `stdio`, `sse` ("deprecated"), and `ws` (only through JSON config).
- Commands:
  - `claude mcp add --transport http <name> <url> [--header "Authorization: Bearer …"]`
  - `claude mcp add [--env K=V] <name> -- <command> [args…]` for stdio
- Scopes: `local` (default, `~/.claude.json`), `project` (`.mcp.json` at the repo root, shared through git), and `user`. Project-scoped servers need an approval prompt.
- `.mcp.json` format: `{"mcpServers": {"name": {"type": "http", "url": …, "headers": {…}}}}`, or `command`/`args`/`env` for stdio. `${VAR}` and `${VAR:-default}` expand in `command`, `args`, `env`, `url` and `headers`. That lets a token stay out of git: `"Authorization": "Bearer ${KANRI_TOKEN}"`.
- It runs two client runtimes. v2 is built on TS SDK 2.0 and negotiates 2026-07-28 with servers that support it. Every other server connects as before.
- **When the server is unreachable:** for HTTP/SSE, "Claude Code retries up to three times. If the connection still fails, Claude Code marks the server as failed". stdio servers get no automatic retries. The user recovers with **Reconnect** in `/mcp` or `/mcp reconnect all`. In `-p` mode, "the session continues without the server's tools."
- `list_changed` notifications make it refetch tools without reconnecting.
- Output limits: a warning above 10,000 tokens, and a default maximum of 25,000 tokens (`MAX_MCP_OUTPUT_TOKENS`). Text results over 50,000 characters are saved to a file.
- Annotations: `readOnlyHint` calls run in parallel with other read-only calls. Calls marked `idempotentHint` or `readOnlyHint` can be repeated once on a new HTTP connection after a dropped connection. `anthropic/requiresUserInteraction` forces a full permission prompt.

### Cursor

- `https://cursor.com/docs/mcp` currently returns **308 → `https://docs.grok.com/build/agents-window/mcp`**. That page documents "Grok Build" but keeps Cursor's paths. **[Unverified]** whether this is still the canonical Cursor documentation. Re-check before relying on it.
- What that page says:
  - Transports: stdio, SSE and Streamable HTTP.
  - Config files: project `.cursor/mcp.json` and global `~/.cursor/mcp.json`, both with an `mcpServers` object.
  - stdio entries take `command`, `args`, `env` and `envFile`. Remote entries take `url` and `headers`.
  - Interpolation: `${env:NAME}`, `${userHome}`, `${workspaceFolder}`.
  - "asks for approval before using MCP tools by default."
- The Figma docs confirm Cursor takes a plain `url` entry pointing at a localhost Streamable HTTP server (https://developers.figma.com/docs/figma-mcp-server/local-server-installation/).
- **[Unverified]** how Cursor behaves when a configured HTTP server is down at startup, and whether it reconnects on its own.

### Alternatives to MCP

| Option | For | Against |
|---|---|---|
| **MCP server** | Native tool discovery in both clients. Typed `inputSchema`. Per-tool approval UI. Annotations (`readOnlyHint`, `destructiveHint`). `isError` results the model can recover from. | You implement a protocol that is still changing (2026-07-28 changed HTTP a lot). |
| **CLI the agent calls** (e.g. `kanri-cli card get …` via Bash) | Works in any agent with a shell. Easy to test by hand. | No schema discovery: the agent has to learn usage from `--help` or a skill/rules file. Approvals go through generic Bash permissions, not per tool. Needs the same discovery/auth to reach the running app. **[Inferred]** |
| **Plain local REST API** | Usable from scripts, curl, and other tools. Obsidian Local REST API started like this and added `/mcp/` later (`src/main.ts:559` in coddingtonbear/obsidian-local-rest-api). | Agents can't call it directly without an MCP or CLI wrapper. `mcp-obsidian` exists only to wrap the REST API in stdio MCP (`src/mcp_obsidian/obsidian.py:12-33` in MarkusPfundstein/mcp-obsidian). |

A REST or CLI layer and an MCP layer can share one internal command set. Obsidian Local REST API does this: "REST and MCP share one implementation" (`src/conditionalRequests.ts:10-12`).

---

## 2. Architecture

### Facts in the repo that constrain every option

- The Rust side registers plugins only. It has no custom commands and no app state (`src-tauri/src/lib.rs:29-58`).
- On mount, the boards store reads `boards` and `pins` from the `LazyStore` once (`stores/boards.ts:59-69`). Every change triggers a debounced `save()` that writes **the whole boards array** back (`stores/boards.ts:74-85`, `418-431`). So the webview's in-memory copy is the source of truth while Kanri runs.
- In Rust, `app.store(".kanri.dat")` returns the same `Store` instance the JS `LazyStore` uses: `build_inner` returns the existing resource if the path is already loaded (`tauri-plugin-store-2.4.3/src/store.rs:189-204`). Rust `Store::set` emits `store://change` (`store.rs:321-325`, `404-409`), and JS can subscribe with `onKeyChange`/`onChange` (`node_modules/@tauri-apps/plugin-store/dist-js/index.d.ts:94-95`). But Kanri doesn't subscribe, and Pinia's next autosave would overwrite a Rust write with its stale copy. That is the same failure CLAUDE.md describes for `pages/import.vue`.
- Store actions fail silently. When a board, column or card isn't found they `return` without an error (`stores/boards.ts:315-318`, `378-383`, `398-407`). A bridge that calls them directly would report success for no-ops.
- `createCard` doesn't assign an ID; callers do (`components/kanban/Column.vue:324`).
- IDs are cuid2 (`utils/idGenerator.js`, `@paralleldrive/cuid2`).
- Boards load only after `layouts/default.vue` mounts (`layouts/default.vue:83-91`), so a request that arrives during startup has to wait for `boards.initialized`.
- Tauri events: Rust `emit`/`emit_to`, frontend `listen`. Payloads are JSON, and the event system is "not designed for low latency or high throughput"; channels are recommended for ordered streams (https://v2.tauri.app/develop/calling-frontend/). Agent request volume is low, so events are adequate. **[Inferred]**

### The request/response relay (needed by (a) and (b))

Prior art, `hypothesi/mcp-server-tauri`:

1. The Rust plugin generates a request ID and parks a `tokio::sync::oneshot` sender in a map.
2. It sends the request to the webview.
3. It listens for a reply event (`__script_result`) carrying that ID, and resolves the oneshot (`packages/tauri-plugin-mcp-bridge/src/commands/execute_js.rs:232-275`).

For Kanri, the frontend side would be a listener registered after `boards.init()`. It would:

- check that the targets exist,
- validate with Zod,
- call `useBoardsStore()` actions such as `createCard`, `mutateCard` and `moveCard`,
- emit a reply.

Because the change goes through Pinia, the open UI re-renders reactively and autosave persists it. **[Inferred]** from the store design.

Rust must time out the wait. Possible causes: the webview is reloading (`window.location.reload()` in `layouts/default.vue:93`, `router.go(0)` after import), the listener isn't registered yet, or the window is hidden. **[Unverified]** whether a hidden macOS WKWebView throttles the 100 ms autosave timer or event delivery.

### Options

| | (a) MCP HTTP server inside Kanri's Rust process | (b) Separate stdio MCP program plus local channel into Kanri | (c) Frontend-only: the webview runs the server | (d) Rust writes the store, frontend reloads |
|---|---|---|---|---|
| **Shape** | Kanri binds `127.0.0.1:<port>/mcp` with Streamable HTTP (e.g. `rmcp` + axum: https://github.com/modelcontextprotocol/rust-sdk). Tool calls go through the event relay to Pinia. | The client launches `kanri-mcp` (Node or Rust) over stdio. It connects to Kanri over a Unix socket / named pipe or a localhost HTTP port. Kanri's Rust side relays to Pinia. | — | Rust `app.store(".kanri.dat").set("boards", …)`, then the frontend reacts to `store://change` and replaces Pinia state. |
| **Prior art** | Figma desktop: `http://127.0.0.1:3845/mcp`, needs the desktop app open, toggled on in Dev Mode (Figma docs above). Obsidian Local REST API: `/mcp/` on 127.0.0.1:27124 with a bearer key (`src/constants.ts:33,129`; `src/main.ts:91-97`). Victauri plugin: embedded MCP on port 7373, debug builds only (docs.rs/victauri-plugin; not read in source). | `mcp-obsidian`: Python stdio → REST API with `OBSIDIAN_API_KEY`. `tauri-plugin-mcp` (P3GLEG): TS stdio server → Rust plugin over a Unix socket (`/tmp/tauri-mcp.sock`, `0600`) or TCP, with an auto-generated token in a `.token` sidecar file (README lines 60-82, 230-246). `hypothesi/mcp-server-tauri`: MCP server → WebSocket into a Rust bridge, ports 9223-9322 (`discovery.rs:16-28`). | None found. A webview can't listen on a socket. | None found. |
| **How writes reach Pinia** | Event relay. | Event relay. | — | Indirectly: the frontend must swap the whole `boards` array, which races the autosave and wipes any half-typed edit in the UI. **[Inferred]** |
| **Discovery** | A fixed port in the client config (Figma, Obsidian). Port conflicts are possible. Port 0 plus discovery doesn't work, because the client config holds a static URL. **[Inferred]** | The shim finds Kanri via a known path: a socket in the app data dir or a discovery file (`port` + `token`) written there by Kanri on start and removed on exit, like the `tauri-plugin-mcp` token sidecar. Kanri's app data dir is where `.kanri.dat` already lives (`store.rs:26-31`, `BaseDirectory::AppData`). | — | — |
| **Kanri closed** | The connection fails. Claude Code retries 3 times, marks the server failed, and the user must **Reconnect** in `/mcp` after opening Kanri. Mid-session restarts may need the same. Cursor: [Unverified]. | The shim starts anyway. Each tool call returns `isError: true` with "Kanri is not running. Open Kanri and retry." The agent can tell the user, and the next call works once Kanri opens. No client reconnect needed. **[Inferred]** from the stdio spec and the Claude Code failure behaviour. | — | — |
| **Auth surface** | A TCP port any local process can reach. Needs a bearer token, `Origin` validation and a `Host` check. | A Unix socket with `0600` permissions limits access to the same user. The stdio side is reachable only by the launching client. Windows named pipes have default ACLs unless restricted (tauri-plugin-mcp README:246). | — | — |
| **Build/distribution cost** | Rust only. One binary. Users add one `url` line. | A second artifact to ship and keep version-compatible: an npm package or a sidecar binary that Kanri installs or bundles. The config needs a `command` path. | — | — |
| **Fit** | Good | Good | Not possible | Poor: fights the autosave design |

One more variant: **(a+b)**. Kanri hosts the HTTP endpoint, and a thin stdio shim proxies to it only to get the friendlier "Kanri is closed" behaviour. Obsidian supports both direct `/mcp/` and the `mcp-obsidian` shim, so users choose.

---

## 3. Prior art (desktop apps exposing themselves while open)

- **Figma desktop MCP server** (https://developers.figma.com/docs/figma-mcp-server/local-server-installation/):
  - Streamable HTTP at `http://127.0.0.1:3845/mcp`.
  - Runs only while the desktop app is open and the user has enabled it in Dev Mode.
  - Set up with `claude mcp add --transport http figma-desktop http://127.0.0.1:3845/mcp`.
  - The page mentions no auth token.
  - Lessons: a fixed port, explicit opt-in in the app's UI, and "is it enabled in the app?" as the troubleshooting step.
- **Obsidian Local REST API** v5.6.0, source read at commit `ef36bf3`:
  - HTTPS on 27124 and optional HTTP on 27123, bound to 127.0.0.1 by default (`src/constants.ts:33-34,129`).
  - A random 128-byte SHA-256 API key is generated on first run (`src/main.ts:91-97`) and compared in constant time (`src/requestHandler.ts:334`). Failed authentication is throttled (`requestHandler.ts:228-232`).
  - It sends `Access-Control-Allow-Origin: *` without credentials, so the bearer key, not origin checks, is its defence (`requestHandler.ts:184-202`).
  - It has an MCP endpoint built on `@modelcontextprotocol/server` 2.0. Every tool declares annotations, e.g. read-only `{readOnlyHint: true, destructiveHint: false}` (`src/mcpHandler.ts:95-96`) and writes with `destructiveHint: true` (`mcpHandler.ts:1162`).
  - For concurrency, `vault_read` returns a `version` token that writes accept as `ifMatch`, "so that write fails, rather than overwriting someone else's change" (`mcpHandler.ts:1273-1278`; `src/conditionalRequests.ts:1-12` maps a failure to HTTP 412).
- **mcp-obsidian:** a stdio Python server that wraps the REST API, using `OBSIDIAN_HOST` (default 127.0.0.1), `OBSIDIAN_PORT` (27124) and `OBSIDIAN_API_KEY`, with 3 s/6 s timeouts (`src/mcp_obsidian/obsidian.py:12-33`, `server.py:26-27`).
- **Tauri crates** (all aimed at test automation or debugging, not end-user data access):
  - `tauri-plugin-mcp` (P3GLEG): socket server plus TS MCP server. Off in release builds unless `.allow_release_builds(true)`. Auth on by default, socket `0600`, and non-loopback TCP without a token is rejected (README:82, 230-246).
  - `tauri-plugin-mcp-bridge` (hypothesi): a WebSocket bridge that **binds `0.0.0.0` by default** (`src/config.rs:10-21`). It reaches the frontend with `webview.eval` plus reply events (`execute_js.rs:232+`).
  - Victauri: an embedded MCP server, debug builds only (docs.rs listing; not read in source).
  - Takeaway: the relay pattern is proven, but none of these crates fits as is. They expose arbitrary JS eval or IPC, which defeats "no delete". **[Inferred]**

---

## 4. Concurrency

### What happens in Kanri today

- **Two agents writing at once:** all mutations run on the webview's single JS thread, and each store action is synchronous, so the actions themselves never interleave. **[Inferred]**
  - Two field edits on the same card: last write wins per field.
  - `createCard` from two agents: both cards land.
  - Read-modify-write sequences across calls can still lose updates. Example: both agents read `tasks`, then each writes back a full array.
  - Note that `setCardTasks` and `setCardTags` replace whole arrays (`composables/useBoard.ts:174-215`).
- **User has `EditCard` open while an agent changes the same card.** The modal holds a reference to the live card object (`pages/kanban/[id].vue:499-507`, `272-275`). So fields rendered straight from props update live: type, priority, due date, tags, tasks, colour (`components/modal/EditCard.vue:46-104`). The exceptions:
  - **Name:** `Name.vue` copies `props.name` into a local input once (`components/card-editor/Name.vue:40`). On blur it emits `save` whenever `input !== props.name` (`:42-45`). If the user had focused the name field, blurring it **reverts the agent's rename**, even if the user typed nothing.
  - **Description:** the Tiptap editor takes `props.description` once as initial `content` and has no `watch` (`components/kanban/KanbanDescriptionEditor.vue:109-128`). The user keeps seeing the old text. If they type anything, blur saves their whole HTML and **overwrites the agent's description**.
  - **Column moves:** `currentlyActiveCardInfo.columnId` is captured when the modal opens. If an agent moves the card to another column, every later edit in the modal calls `mutateCard(board, staleColumnId, cardId)`, which finds nothing and returns silently (`stores/boards.ts:377-386`). **The user's edits are dropped.**
- **Drag and drop:** `Column.onDrop` copies `props.cardsList` at drop time and emits the full array to `reorderCards` (`components/kanban/Column.vue:230-250`). The copy is taken synchronously from current state, so an agent card created mid-drag survives. **[Inferred]**
- **Autosave:** any change, from an agent or the user, schedules one full-array save 100 ms later (`stores/boards.ts:418-431`). There is no per-write durability acknowledgement. A tool reply sent right after the Pinia mutation can still precede the disk write by about 100 ms. **[Inferred]**

### What comparable systems do

- **Obsidian Local REST API:** optimistic concurrency. Reads return a version, and writes accept `ifMatch`; on mismatch nothing is written and the server answers 412 (`src/conditionalRequests.ts:1-60`; `mcpHandler.ts:1273-1278`).
- **MCP:** no protocol sessions. State that spans calls uses explicit handles passed as tool arguments, and a stale handle "should return a tool execution error that says so, so the model can recover" (https://modelcontextprotocol.io/specification/2026-07-28/server/tools, "Stateful Tools").
- **Kanri:** has `lastEdited` per **board** only (`types/kanban-types.d.ts:22-30`). There is no per-card version or `updatedAt`, so a card-level version check needs either a new field or a hash of the card's JSON. **[Inferred]**

---

## 5. Security

### MCP spec

- **Streamable HTTP** (https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http, "Security & Endpoint"):
  - Servers "MUST validate the `Origin` header on all incoming connections to prevent DNS rebinding attacks". An invalid `Origin` → 403.
  - "When running locally, servers SHOULD bind only to localhost (127.0.0.1) rather than all network interfaces (0.0.0.0)."
  - "Servers SHOULD implement proper authentication for all connections."
- **Security best practices, "Local MCP Server Compromise"** (https://modelcontextprotocol.io/specification/latest/basic/security_best_practices):
  - It lists "an insecure local server that's left running on localhost via DNS rebinding" and "Attackers can access legitimate local MCP servers via compromised JavaScript".
  - For servers meant to run locally: "Use the `stdio` transport to limit access to just the MCP client". If using HTTP: "Require an authorization token" or "Use unix domain sockets or other Interprocess Communication (IPC) mechanisms with restricted access".
- **Tools page** (https://modelcontextprotocol.io/specification/2026-07-28/server/tools):
  - Servers MUST "Validate all tool inputs", "Implement proper access controls", "Rate limit tool invocations", and "Sanitize tool outputs".
  - Clients "MUST consider tool annotations to be untrusted unless they come from trusted servers". So annotations inform approval UIs but don't enforce anything.

### Who else could reach a Kanri server

**[Inferred]** unless cited.

- **Any process of the same user** can reach a 127.0.0.1 TCP port, read a token file in the user's app data dir, and open a `0600` Unix socket. "The IPC trust boundary on all platforms is 'same user'" (tauri-plugin-mcp README:246).
- **Other users** on the machine can reach a TCP port, but not a `0600` socket.
- **Web pages in the user's browser:**
  - Through DNS rebinding.
  - Through "simple" cross-origin POSTs (`text/plain`, no preflight) to localhost.
  - Origin validation, plus a required custom `Authorization` header that triggers a preflight the server refuses, blocks both.
  - Claude Code and Cursor send requests from Node, not a browser, so a server can reject any request that carries an `Origin` header at all. **[Inferred]**
- **Prompt-injected agents:** text inside a card (written by anyone, including an earlier agent run) is untrusted input to the next agent. "No delete" limits the damage. **[Inferred]**
- **The LAN**, if bound to `0.0.0.0`. `tauri-plugin-mcp-bridge` does this by default (`src/config.rs:10-21`), which is the thing to avoid.

### `src-tauri/capabilities/main.json`

- Capabilities govern what the **webview** may invoke in Rust. A Rust-side HTTP or socket server needs no capability entry. **[Inferred]**
- The relay's webview side uses `listen`/`emit` from `@tauri-apps/api/event`. Those are already granted: `core:default` includes `core:event:default`, which grants `allow-listen`, `allow-unlisten`, `allow-emit` and `allow-emit-to` (https://v2.tauri.app/reference/acl/core-permissions/; `src-tauri/capabilities/main.json` already lists `core:default`).
- If the webview replies through a custom `#[tauri::command]` instead of an event: app commands are allowed for all windows unless the app restricts them with `tauri_build::AppManifest::commands`, which generates `allow-`/`deny-` permissions (https://docs.rs/tauri-build/latest/tauri_build/struct.AppManifest.html). **[Unverified]** that the default is "allowed": the docs I read don't say so explicitly.
- If the user toggles the feature from the Settings page, the setting needs the usual persisted-setting plumbing (CLAUDE.md), not a capability.
- The macOS bundle sets `"entitlements": null` (`src-tauri/tauri.conf.json:28`), so it is unsandboxed, and binding a socket needs no entitlement. **[Inferred]**

---

## 6. Tool design

### Guidance

- **Anthropic, "Writing effective tools for agents"** (https://www.anthropic.com/engineering/writing-tools-for-agents):
  - "More tools don't always lead to better outcomes". Don't wrap every endpoint; consolidate, e.g. `schedule_event`, and `search_contacts` instead of `list_contacts`.
  - Namespace related tools with common prefixes.
  - "eschew low-level technical identifiers" and return meaningful names. Offer a `response_format` of `concise`/`detailed`.
  - Use "pagination, range selection, filtering, and/or truncation". Claude Code caps responses at 25,000 tokens by default.
  - Errors should "clearly communicate specific and actionable improvements". Name parameters unambiguously (`user_id`, not `user`).
- **MCP tools spec** (https://modelcontextprotocol.io/specification/2026-07-28/server/tools):
  - Input-validation and business-logic failures are **tool execution errors** (`isError: true`) "that language models can use to self-correct". Protocol errors are for unknown tools or malformed requests.
  - `structuredContent` plus `outputSchema` are optional. When returning structured content, also return serialized JSON as text.
  - Return tools in a deterministic order.
  - The tool annotation type is `ToolAnnotations` (https://modelcontextprotocol.io/specification/2026-07-28/schema#toolannotations). Its fields (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) are confirmed by their use in Obsidian's server (`mcpHandler.ts:95-96,1162`) and the Claude Code docs.

### Identifiers in Kanri

From `types/kanban-types.d.ts`:

- **Board:** `id: string`, required (`:25`).
- **Column:** `id: string`, required (`:40`).
- **Card:** `id?: string`, **optional** (`:65`). Cards saved by old versions can lack an ID. `Column.vue` backfills missing IDs on mount, but **only for columns that are rendered** (`components/kanban/Column.vue:367-368`). Boards never opened in the UI can still hold ID-less cards.
- **Task and Tag IDs:** optional (`:46,51`).
- **Divider cards:** a card named `"---"` is a divider, not a card (`components/kanban/Card.vue:180`, `Column.vue:208`).
- **Identifying cards:** `stores/boards.ts` actions key cards by `(boardId, columnId, cardId)`. cuid2 IDs are unique in practice, so an agent-facing API can take just `card_id` and resolve the board and column server-side. That avoids stale `columnId` errors after moves. **[Inferred]**
- **Names alongside IDs:** return names with IDs (board title, column title) so the agent can talk to the user in names, per the Anthropic guidance.

### Keeping responses small

- A board with long HTML descriptions can exceed 25k tokens. **[Inferred]**
- Typical shape: `list_boards` (id, title, column names, card counts); `get_board` (columns with card **summaries**: id, name, type, priority, due date, tag names, task progress, no descriptions); `get_card` (full card); `search_cards` (text/tag/column filters, limit + cursor).
- Descriptions are stored as **HTML** produced by Tiptap (`KanbanDescriptionEditor.vue:126`). Return them as-is or converted to Markdown, and decide what agents may write (see open decisions).

### Enforcing "no delete" in the design

- **Don't expose delete-capable store actions:** `removeBoard`, `removeColumn`, `deleteCard`, `deleteAllColumnCards` and `removeGlobalTag` (`stores/boards.ts:111,271,342,354,191`). The webview listener should be an explicit allowlist of operations, not a generic "call any action" or "eval JS" bridge.
- **Don't expose whole-collection setters**, which delete by omission: `upsertBoard`, `updateColumn`, `reorderColumns`, `reorderCards` (`:94,305,290,387`). Expose `move_card(card_id, to_column_id, position?)` instead.
- **Edits that can still lose data,** with possible mitigations:
  - Overwriting `description` wholesale → require `if_match`, or offer `append_to_description`. Keep the previous value in the tool result so it can be restored.
  - Replacing `tasks`/`tags` arrays → per-item ops (`add_task`, `set_task_finished`, `rename_task`, `add_tag`) instead of full arrays.
  - Setting `name` to an empty string → reject; the UI also rejects whitespace-only names (`Name.vue:43`).
  - Moving every card out of a column empties it without deleting anything. It's reversible, but a bulk move tool would make it easy. **[Inferred]**
  - `moveCard` always appends at the end (`stores/boards.ts:411`) and can cross boards (`MoveTo.vue:103`). Decide whether agents may move cards across boards.
  - Renaming a column or board changes what the user sees everywhere. Decide whether it's in scope.
  - Creating a divider card (`name: "---"`) by accident.
- **Belt and braces:** set `destructiveHint: false` on all tools and `readOnlyHint: true` on reads. Remember that annotations are untrusted hints, not enforcement (spec, above).

---

## 7. Edge cases

1. **Invalid or unknown IDs:** store actions no-op silently (`stores/boards.ts:315-318,378-383`). The bridge must check first and return `isError` with an actionable message, e.g. "No card with id X. Call search_cards to find it."
2. **Board deleted by the user while the agent works:** the next call hits the unknown-ID path. A board with the `MoveTo` target removed fails `moveCard` silently (`:398-404`).
3. **Wrong field types:** there is **no validation on the store path**. Zod runs only on import (`types/json-schemas.ts`). Its `type`/`priority` use `.catch(undefined)`, which **silently drops** bad values (`:62-63`). For agent input, use strict schemas that report errors instead.
4. **The Zod card schema is out of date:** it lacks `isDueDateCounterRelative` and `isDueDateCompleted`, and the board schema lacks `createdAt` (`types/json-schemas.ts:46-65,82-89` vs `types/kanban-types.d.ts:22-30,61-74`). Reusing these schemas as-is for agent input would strip those fields. `dueDate` is a string in Zod but `Date | string | null` in the type. Pick one wire format (ISO 8601).
5. **Very long text:** descriptions and names have no length limit in the store. Cap input sizes. Output above 25,000 tokens hits the Claude Code limit, and text results above 50,000 characters get saved to a file (Claude Code MCP docs).
6. **HTML in descriptions:** agent-written raw text or Markdown renders as one paragraph unless converted. Agent-written HTML is rendered by Tiptap/StarterKit, which drops unknown nodes **[Inferred]**. Treat card text read back by an agent as untrusted (prompt injection).
7. **Multiple windows/instances:**
   - The app has one window, `main` (`src-tauri/tauri.conf.json:48-56`).
   - `tauri-plugin-single-instance` focuses the existing instance instead of starting a second (`src-tauri/src/lib.rs:47-56`). On macOS it uses `/tmp/<identifier>_si.sock` (`tauri-plugin-single-instance-2.4.2/src/platform_impl/macos.rs:60-70`).
   - Port or socket conflicts between instances are therefore unlikely in normal use. But `pnpm tauri dev` and an installed release share the identifier `tech.trobonox.kanri` (`tauri.conf.json:45`) and the same app data dir. **[Inferred]** They would contend for the same `.kanri.dat`, port and socket.
8. **Kanri quits or reloads mid-request:**
   - The relay's oneshot never resolves, so it needs a timeout.
   - The pending write may be in Pinia but not on disk if the quit lands inside the 100 ms debounce. **[Unverified]** whether Tauri flushes on exit; the store plugin has an exit hook at `lib.rs:453`.
   - Claude Code repeats a call only if it is marked `idempotentHint` or `readOnlyHint`. So `create_card` should not be marked idempotent unless it takes a client-supplied idempotency key.
9. **Startup ordering:** requests can arrive before `boards.init()` finishes or before the listener registers (`layouts/default.vue:83-91`). If boards fail to load (`boardsFailed`), the bridge must refuse writes. Otherwise autosave of an empty array would wipe data. **[Inferred]**
10. **Older saved data:**
    - Cards without `id` (see §6).
    - Boards without `createdAt`, backfilled on init (`stores/boards.ts:139-148`).
    - Cards without `type`/`priority`/`tasks`/`tags`, all optional.
    - Dates come back as strings.
    - Responses should normalise missing fields rather than omit them inconsistently.
11. **Global tags vs card tags:** card tags are copies of a board's `globalTags` (id, text, style, color), kept in sync by `_propagateGlobalTag` (`stores/boards.ts:237-261`). An agent adding a tag must reference an existing global tag ID, or create one through `addGlobalTag`. A free-form tag object would drift.
12. **Hidden window or autostart:** Kanri can hide its window (`core:window:allow-hide`, `core:app:allow-app-hide` in `capabilities/main.json`) and autostarts through a LaunchAgent (`lib.rs:42-45`). **[Unverified]** whether WKWebView throttles JS timers or event delivery while hidden, which would delay replies and autosave.

---

## Open decisions (for a later grilling session)

1. Architecture: (a) in-process HTTP, (b) stdio shim plus a local channel, or both, given the "Kanri is closed" behaviour difference in Claude Code.
2. Channel between the shim and Kanri, if (b): a Unix socket / named pipe or a localhost TCP port. How Windows pipe ACLs are handled.
3. Discovery: a fixed port, or a discovery file (port + token) in the app data dir. Behaviour on port conflict.
4. Auth: a token generated on first run and shown in Settings (Obsidian), or a per-launch token in a `0600` file (tauri-plugin-mcp). How the token gets into `.mcp.json` and `.cursor/mcp.json` without being committed.
5. Opt-in: off by default with a Settings toggle (Figma's model)? Whether there's a visible "agent connected / last agent action" indicator in the UI.
6. Shim language and distribution, if (b): Node (npx, TS SDK v2) or a Rust binary bundled with Kanri. Which MCP revision(s) to support (2026-07-28 only, or 2025-11-25 as well for Cursor).
7. Exact tool list and granularity: per-field setters vs one `update_card` with a partial patch. Whether column or board renames and creating columns or boards are in scope.
8. Whether cross-board `move_card` is allowed, and whether moves take a position.
9. Concurrency policy: last write wins, per-card version/`if_match` (needs a new card field or a content hash), or refusing writes to the card open in `EditCard`.
10. Whether to fix the `EditCard` stale-name, stale-description and stale-columnId problems as part of this feature or separately.
11. Description format on the wire: HTML as stored, Markdown with conversion, or plain text only. Append vs replace semantics.
12. Response size policy: summary vs detail levels, pagination defaults, and maximum input lengths.
13. Write durability: reply after the Pinia mutation, or after the next successful `save()`.
14. Undo and audit: keep a log of agent changes with previous values, and possibly an "undo last agent change" in the UI.
15. Behaviour while boards are loading or failed to load, and the timeout length for the webview relay.
16. How to backfill card IDs for boards that were never opened, before agents can address those cards.
17. Whether to bring `kanriCardSchema` in line with `Card` (due-date flags, `createdAt`) so agent validation can reuse it.
18. Dev vs release coexistence: a separate identifier, port or socket for `pnpm tauri dev`.

## Not verified

- Cursor's current documentation: `cursor.com/docs/*` redirects to `docs.grok.com`. Cursor's reconnect behaviour when a server is down.
- Whether Tauri app commands are allowed by default without capability entries (the docs pages I read don't say so explicitly).
- Whether hidden-window WKWebView throttles timers or events.
- Whether pending autosaves flush when Kanri quits.
- Victauri's design, beyond the docs.rs summary.
