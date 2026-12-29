<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Agent access goes through a stdio helper and a local Unix socket or Windows named pipe, not an HTTP server in Kanri

Agents reach a running Kanri through a small Node MCP program that their client launches over stdio. That program forwards each tool call over a local endpoint, readable only by the user, to Kanri, which applies it through its own board store. On macOS and Linux the endpoint is an owner-only Unix socket in the app data folder. On Windows it is a named pipe whose DACL allows only the current user. We chose this over Kanri serving MCP on a localhost HTTP port, the pattern Figma desktop and Obsidian use, for two reasons. First, when Kanri is closed, a stdio helper can answer "Kanri isn't running" and recover once it opens, whereas Claude Code marks an unreachable HTTP server as failed and needs a manual reconnect. Second, an owner-only socket or current-user pipe removes the need for a token, Origin checks and DNS-rebinding defences, and the MCP spec prefers stdio for local servers.

## Consequences

- Kanri ships two pieces that must stay compatible: the app and the helper program, and the helper also owns the tool definitions, so it can list them while Kanri is closed.
- Windows uses a named pipe with a current-user DACL; macOS and Linux keep the owner-only Unix socket in the app data folder.
- Windows pipe names (`\\.\pipe\tech.trobonox.kanri.agent` and `\\.\pipe\tech.trobonox.kanri.agent-dev`) are machine-wide. Kanri creates the first instance with `FILE_FLAG_FIRST_PIPE_INSTANCE` and refuses to start agent access if the name is already taken. If Kanri did not bind, a helper can still connect to whoever currently owns that name.
- No agent write touches `.kanri.dat` directly: the board store's autosave would overwrite it.
