<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 05: Tracer bullet: an agent lists my boards

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`. See `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md`.

**What to build:** The thinnest complete path for agent access. With agent access switched on in Settings and the helper program registered in Claude Code, an agent can call `kanri_list_boards` and get each board's ID, title, column names and card counts from the running Kanri. With Kanri closed, the call returns "Kanri isn't running. Open Kanri and retry." and works again once Kanri opens, with no reconnect in Claude Code.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] A shared tool catalogue module defines each tool's name, description, input schema and annotations; it starts with `kanri_list_boards`, marked read-only.
- [ ] A helper program package in this repo, built to one JS file run with `node`, serves MCP over stdio using the official MCP TypeScript SDK and lists tools from the catalogue even when Kanri is closed.
- [ ] The helper forwards each tool call over a Unix socket as newline-delimited JSON with a request ID, connecting fresh on each call.
- [ ] The helper uses the installed app's socket by default, and the `KANRI_SOCKET` environment variable overrides the path.
- [ ] Kanri's Rust side listens on `agent.sock` (installed builds) or `agent-dev.sock` (dev builds) in the app data folder, with owner-only permissions, and removes the socket on exit.
- [ ] The relay passes each request to the webview as an event and returns the matching reply, timing out with an error if none arrives.
- [ ] A frontend agent request handler answers `kanri_list_boards` from the boards store.
- [ ] While boards are loading, requests wait up to 5 seconds and then fail with "Kanri is still loading, retry shortly"; if boards failed to load, every request is refused with a message saying so.
- [ ] Business errors are returned as MCP tool errors, never protocol errors.
- [ ] A persisted agent access setting, off by default, with a switch in Settings; when off, Kanri keeps no socket open. The setting follows the usual settings plumbing (load, setter, export and import key lists, schema).
- [ ] On Windows the relay does not start.
- [ ] Handler tests (vitest, real boards store) cover listing, loading and failed-load states.
- [ ] Helper tests (MCP SDK in-memory client, fake socket server) cover the tool list with Kanri closed, "Kanri isn't running", recovery, forwarding and the `KANRI_SOCKET` override.
- [ ] Manually verified: a real Claude Code session lists boards from `pnpm tauri dev` using `KANRI_SOCKET`.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
