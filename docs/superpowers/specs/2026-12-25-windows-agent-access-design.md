<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Agent access on Windows

Status: draft for review

Builds on: `.scratch/agent-access/spec.md` and `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md`. Vocabulary: `GLOSSARY.md`.

Canonical tracker copy: `.scratch/windows-agent-access/spec.md`.

## Problem Statement

Agent access works on macOS and Linux, but not on Windows. The relay listens on a Unix socket, Settings hides the Agents section on Windows, and the helper has no Windows path. A Windows user who wants Claude Code or Cursor to read and change cards has no way to turn that on.

The helper is also not in the installer. Settings currently shows the source-folder path of the machine that built the frontend, so a Windows computer that only has the installed app cannot set up agent access from Settings.

## Solution

Windows gets the same agent access as macOS and Linux: an opt-in Settings switch, setup snippets for Claude Code and Cursor, and the existing tools while Kanri is open. Agents still never delete anything.

On Windows, Kanri listens on a named pipe that only the current user can open. The helper, wire format, and board writes stay the same. The helper JS file is bundled in every platform's installer, and Settings shows that installed path. Node.js is still required to run the helper. WSL is not required.

## User Stories

### Setting up on Windows

1. As a Windows user, I want the Agents section in Settings, so that I can turn agent access on and off.
2. As a Windows user, I want agent access to work without WSL, so that a normal Windows install of Cursor or Claude Code is enough.
3. As a Windows user, I want only programs running as my user to reach agent access, so that other users on the computer cannot.
4. As a Windows user, I want Settings to show a Claude Code command that is valid in PowerShell, with the real helper path filled in.
5. As a Windows user, I want Settings to show a Cursor configuration snippet with the real helper path filled in.
6. As a Windows user, I want Settings to show whether an agent is connected, so that I can tell whether setup works.
7. As a Windows user, I want agent access to keep working after I quit and reopen Kanri, without reconnecting in Claude Code or Cursor.

### Bundled helper

8. As a user of an installed Kanri, I want Settings to point at the helper file that came with the app, so that I do not need the source tree.
9. As a developer, I want a development build to keep using this repo's helper file, so that I can test helper changes without installing.
10. As a developer, I want a development build to use a separate connection from the installed app, so that agents do not touch the installed app's boards through the wrong listener.

### Same agent behaviour

11. As an agent on Windows, I want the same tools, errors, and safety rules as on macOS and Linux.
12. As an agent, I want a clear "Kanri isn't running" error when Kanri is closed, and a clear "agent access is turned off" error when the switch is off.
13. As an agent, I want tool calls to recover after Kanri is opened again, without restarting the helper.

## Implementation Decisions

### Shape

- Keep the three-part chain: stdio helper, local relay in the Tauri process, agent request handler in the webview. The catalogue and handler do not change.
- **macOS and Linux:** keep the owner-only Unix socket in the app data folder: `agent.sock` installed, `agent-dev.sock` in debug builds.
- **Windows:** listen on a named pipe:
  - installed: `\\.\pipe\tech.trobonox.kanri.agent`
  - debug: `\\.\pipe\tech.trobonox.kanri.agent-dev`
- The wire format stays newline-delimited JSON. Each tool call uses its own connection. The helper still holds one idle connection so Settings can show that an agent is connected.
- `KANRI_SOCKET` still overrides the default endpoint. On Windows that value is a pipe path.
- No localhost HTTP server, no token, no WSL bridge.

### Windows pipe security

The default Windows named-pipe DACL grants read access to Everyone and Anonymous. That is not acceptable.

- Create the pipe with an explicit security descriptor that allows only the current user, matching the Unix `0o600` rule.
- Create the first instance with `FILE_FLAG_FIRST_PIPE_INSTANCE`. If the name is already taken, log the failure and do not start agent access. Do not attach to a pipe another process created.
- Reject remote clients. Keep this explicit even though Tokio defaults to rejecting them.
- Use byte mode. The protocol is a byte stream of newline-delimited JSON.
- After the first instance is listening, create further instances without the first-instance flag. Keep at least one listening instance available so a client does not see "not found" between connections.
- Later instances use the same security descriptor, pipe type, and access mode as the first.

### Off marker

Named pipes are not files, so the off marker cannot live next to the pipe.

- **Unix:** keep today's marker names: `agent.sock.off` and `agent-dev.sock.off` in the app data folder.
- **Windows:** write `agent.off` or `agent-dev.off` in `%APPDATA%\tech.trobonox.kanri`. The marker still holds Kanri's process ID.
- The helper looks up the marker from the endpoint it is using:
  - Unix socket path: `<socket>.off`, as today.
  - Windows default or `KANRI_SOCKET` pipe path: the matching `.off` file in the app data folder.
- If `KANRI_SOCKET` is set to a Windows pipe path, the helper still uses that pipe. It reads `agent-dev.off` when the pipe name ends with `.agent-dev`, otherwise `agent.off`, both in the app data folder.

### Helper paths

On Windows, without `KANRI_SOCKET`, the helper connects to `\\.\pipe\tech.trobonox.kanri.agent`. The app data folder for the off marker is `APPDATA` if set, otherwise `%USERPROFILE%\AppData\Roaming`, then `tech.trobonox.kanri`.

Missing-pipe errors that mean nothing is listening, including the Windows equivalents of "not found" and "connection refused", become "Kanri isn't running" or "agent access is turned off", using the marker as today.

### Bundling

- Add `agent-helper/dist/kanri-agent.js` to `bundle.resources` on every platform. `pnpm tauri build` already builds the helper first.
- Installed builds resolve that file with Tauri's `resolveResource` and show the real filesystem path in Settings.
- Development builds keep showing this repo's `agent-helper/dist/kanri-agent.js`.
- The helper is still launched with `node`. It is not a sidecar `.exe`, and it is not published to npm.
- Node.js remains a requirement on every platform.

### Settings and setup

- Show the Agents section on Windows. `supportsAgentAccess()` is true on desktop platforms.
- The agent client plugin starts on Windows.
- Development Windows setup passes `KANRI_SOCKET=\\.\pipe\tech.trobonox.kanri.agent-dev`.
- On macOS and Linux, the Claude Code command keeps POSIX quoting.
- On Windows, the Claude Code command uses PowerShell quoting: wrap a path in double quotes when needed, and escape embedded double quotes.
- Cursor setup stays JSON with `command: "node"` and the helper path. No shell quoting is required there.
- Windows Cursor text should name `%USERPROFILE%\.cursor\mcp.json` rather than `~/.cursor/mcp.json`.
- New UI strings go in `i18n/locales/en.json`. Other locales fall back to English. Keep placeholders identical.

### Lifecycle and errors

Existing messages stay:

- Kanri closed: "Kanri isn't running. Open Kanri and retry."
- Access off: "Agent access is turned off in Kanri's Settings."
- Boards still loading, boards failed to load, and relay timeout keep their current text.

Switching agent access off closes the Unix socket or named pipe immediately and writes the off marker. Quitting Kanri closes the listener and removes the marker.

If the Windows pipe cannot be created, Kanri logs the error and leaves agent access unavailable. It does not fall back to HTTP or an unrestricted pipe.

### Docs

- Update ADR-0001: Windows is supported through a named pipe with a current-user DACL. macOS and Linux keep the Unix socket.
- Update CLAUDE.md's agent access section: the relay is a Unix socket on macOS/Linux and a named pipe on Windows; the helper is bundled as a resource.

## Testing Decisions

Tests drive the public seam and assert observable outcomes.

- **Helper unit tests:** Windows default pipe path, `%APPDATA%` marker folder, `KANRI_SOCKET` override, and Windows off-marker lookup. Existing fake-server tests keep using Unix sockets on macOS and Linux. Path resolution for `win32` can be tested on any host by passing the platform argument.
- **Setup unit tests:** Windows PowerShell quoting for the Claude Code command, including a helper path with spaces. Cursor JSON still uses `node` and the helper path, and still includes `KANRI_SOCKET` when given a pipe path.
- **Playwright:** with the stubbed platform set to Windows, Settings shows the Agents section. Development setup names the Windows debug pipe. The current "Settings has no agent access section" test is replaced.
- **Relay:** owner-only pipe permissions, first-instance rejection, and separate debug/installed pipes stay a manual Windows smoke test, matching today's Unix relay policy.
- **Windows runtime check:** on a Windows 10/11 machine with Node.js, install or run this build, turn agent access on, register the helper from the Settings snippets, list boards from Cursor or Claude Code, change a card, and confirm the change is saved. WSL is not part of this check.

Run with `pnpm test` and `pnpm test:e2e`. A Windows named-pipe smoke test needs a Windows host or `windows-latest`; this Mac cannot prove the pipe ACL.

## Out of Scope

- Agents running in WSL reaching Kanri on Windows.
- A standalone helper `.exe`, or removing the Node.js requirement.
- Localhost HTTP, tokens, or any network-reachable endpoint.
- Changing the MCP tools, card-number rules, or no-delete policy.
- Authenticode signing, WebView2 packaging changes, or producing the Windows installer itself. Those remain the earlier Windows-build work.
- Publishing the helper to npm.
- Contributing this upstream.

## Further Notes

- A Windows computer needs Node.js on `PATH` for Cursor or Claude Code to launch the helper. It does not need WSL, Visual Studio, or a Kanri source checkout once the helper is bundled.
- Development builds and the installed app still share `.kanri.dat`. The separate debug pipe only keeps agents apart.
- `pnpm generate` is still required before `pnpm tauri build`. The helper build does not generate the frontend.
- Capabilities already grant the webview event listen/emit used by the relay. Resolving the helper path with `resolveResource` does not require the webview to read the helper file; Node does that.
