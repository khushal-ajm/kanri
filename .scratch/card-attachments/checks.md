<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Card attachments: checks before building

Date: 2026-12-29. Machine: macOS 27.2.1, Apple silicon, 4K display shown as 1920x1080 (`devicePixelRatio` 2).
Windows and Linux were not available: nothing was run on them.

## 0. New permissions and CSP (measured)

A `tauri dev` run and a debug build both started with the new capabilities, using a temporary identifier and HOME.

- In `$APPDATA/attachments`, these worked at runtime: mkdir, writeFile, copyFile, rename, exists, stat, readDir, open and read, recursive remove.
- In the debug build (where the CSP applies), video loaded through `convertFileSrc`, and an `iframe` and an `object` pointing at an attached HTML file were blocked (`frame-src` and `object-src` violations).
- Not run: `openPath` (it would open an app on screen). Only the permission identifier was checked, by the build.

## 1. Drop position (read from source, NOT checked with a real drag)

Tauri types the position as `PhysicalPosition` on every platform, but the units differ (wry 0.55.1, tauri-runtime-wry 2.11.4, which passes wry's numbers through unchanged).

| Platform | Source | Units | Use |
| --- | --- | --- | --- |
| macOS | `wkwebview/drag_drop.rs`: `draggingLocation()` and `frame().size.height`, both AppKit points, no scale factor applied | logical | as given |
| Windows | `webview2/drag_drop.rs`: screen point through `ScreenToClient` | physical (assumes a DPI-aware process) | divide by `devicePixelRatio` |
| Linux | `webkitgtk/drag_drop.rs`: GTK `drag-drop` widget coordinates | logical | as given |

For Task 7: neither "always divide" nor "never divide" is right; it depends on the platform. No fallback to `zoneAt` returning `"comment"` or `"card"` is indicated by this. Confirm with one real drag on each platform, on a Retina or scaled display.

## 2. Video playback (measured on macOS only)

Generated 4 s ffmpeg samples with sound, codecs confirmed with ffprobe, copied into the attachments folder and played muted in the debug build's webview. Same result in two rounds.

| File | Codec (tag) | Plays |
| --- | --- | --- |
| `.mp4` | H.264 (avc1) | yes |
| `.mov` | H.264 (avc1) | yes |
| `.mov`, name with spaces and `#` | H.264 (avc1) | yes |
| `.mp4` | HEVC (hvc1) | yes |
| `.mov` | HEVC (hvc1) | yes |
| `.mov` | HEVC (hev1) | no (error 4) |
| `.webm` | VP8 + Opus | yes |
| `.webm` | VP9 + Opus | yes |
| broken `.mp4` (control) | random bytes | no (error 4) |

A real macOS screen recording was not tested. Audible sound was not checked. Not checked on Windows or Linux.

## 3. Folder the agent helper starts in

- Claude Code: starts in the project folder (`lsof` on the four running helpers: each had the folder of its own session as cwd).
- Cursor: not checked. Its MCP documentation does not say what the default folder is.
- Codex: not checked. Its documentation lists an optional `cwd` setting but does not give the default.

For Task 11: the project folder is unconfirmed for Cursor and Codex.

Sources: <https://cursor.com/docs/context/mcp> (redirects to <https://docs.grok.com/build/agents-window/mcp>), <https://learn.chatgpt.com/docs/extend/mcp.md>.
