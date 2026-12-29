/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2026 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// The setup that Settings offers to copy, so that Claude Code and Cursor start
// the helper program for every project. The name `kanri` is what agents see.

const posixQuote = (word: string): string =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`;

const powershellQuote = (word: string): string =>
  /^[\w@%+=:,.\\/-]+$/.test(word) && !/\\{2}/.test(word) ? word : `"${word.replaceAll('"', '`"')}"`;

/**
 * The terminal command that registers the helper in Claude Code for all
 * projects. A development build passes its own socket, so the helper reaches
 * it instead of the installed app.
 */
export const claudeCodeCommand = (
  helperPath: string,
  socketPath?: string,
  os: "macos" | "linux" | "windows" = "linux",
): string => {
  const quote = os === "windows" ? powershellQuote : posixQuote;
  return [
    "claude mcp add --scope user kanri",
    ...(socketPath ? [`--env ${quote(`KANRI_SOCKET=${socketPath}`)}`] : []),
    `-- node ${quote(helperPath)}`,
  ].join(" ");
};

/** The `~/.cursor/mcp.json` content that registers the helper in Cursor for all projects. */
export const cursorConfig = (helperPath: string, socketPath?: string): string =>
  JSON.stringify(
    {
      mcpServers: {
        kanri: { command: "node", args: [helperPath], ...(socketPath ? { env: { KANRI_SOCKET: socketPath } } : {}) },
      },
    },
    null,
    2,
  );
