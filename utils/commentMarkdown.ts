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

// How the card editor shows a comment's Markdown. Kept apart from comments.ts,
// which the agent helper bundles, so the helper doesn't carry markdown-it.

import MarkdownIt from "markdown-it";

// Raw HTML is shown as text. Links and images are off too: following a link
// would navigate Kanri's own window away, so they stay readable as text.
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable(["link", "image", "autolink"]);

/** A comment's Markdown as HTML that holds no markup from the text itself. */
export const renderCommentMarkdown = (text: string): string => markdown.render(text);
