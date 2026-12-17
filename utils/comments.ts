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

// Comment rules shared by the card editor, agents and import, and how an
// agent author is named. The agent helper bundles this file through the
// catalogue, so it imports nothing.

/** Most characters in a comment, as Markdown. */
export const maxCommentLength = 10_000;

/** Whether a comment has something besides whitespace. */
export const hasCommentText = (text: string): boolean => /\S/.test(text);

/** Comments oldest first, as a new list. Comments are kept in that order; sorting covers hand-edited or imported data. */
export const sortComments = <T extends { createdAt?: Date | string }>(comments: readonly T[]): T[] => {
  const time = (comment: T) => new Date(comment.createdAt ?? 0).getTime() || 0;
  return [...comments].sort((a, b) => time(a) - time(b));
};

/** MCP client names, as clients report them in `clientInfo`, and the names people know them by. */
const knownAgents: Record<string, string> = {
  "claude-code": "Claude Code",
  "claude-ai": "Claude",
  "cursor-vscode": "Cursor",
  cursor: "Cursor",
  "codex-mcp-client": "Codex",
  "Visual Studio Code": "VS Code",
  windsurf: "Windsurf",
  "gemini-cli-mcp-client": "Gemini CLI",
};

/** The name to show for an agent, or undefined when it gave none. */
export const agentDisplayName = (agentName: string | undefined): string | undefined =>
  agentName ? (knownAgents[agentName] ?? agentName) : undefined;
