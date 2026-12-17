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

// Shared by the card editor's comment list: how a comment's Markdown is shown
// and how its agent author is named.

import MarkdownIt from "markdown-it";

// Raw HTML is shown as text. Links and images are off too: following a link
// would navigate Kanri's own window away, so they stay readable as text.
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable(["link", "image", "autolink"]);

/** A comment's Markdown as HTML that holds no markup from the text itself. */
export const renderCommentMarkdown = (text: string): string => markdown.render(text);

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
