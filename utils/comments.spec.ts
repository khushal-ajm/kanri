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

import { describe, expect, it } from "vitest";
import { agentDisplayName, renderCommentMarkdown } from "./comments";

describe("comment Markdown", () => {
  it("renders the usual formatting", () => {
    const html = renderCommentMarkdown("**Tests** pass: `42`\n\n- one\n- two");
    expect(html).toContain("<strong>Tests</strong>");
    expect(html).toContain("<code>42</code>");
    expect(html).toContain("<li>one</li>");
  });

  it("shows raw HTML as text, never as markup", () => {
    const html = renderCommentMarkdown('<img src=x onerror="alert(1)"> <script>alert(2)</script>');
    expect(html).not.toMatch(/<img|<script/);
    expect(html).toContain("&lt;img");
  });

  it("shows links and images as text, so nothing navigates the app away", () => {
    const html = renderCommentMarkdown("[docs](https://example.com) ![x](https://example.com/x.png) <https://a.dev> https://b.dev javascript:alert(1)");
    expect(html).not.toMatch(/<a |<img/);
    expect(html).toContain("https://example.com");
  });
});

describe("agent names", () => {
  it("names known clients as people know them", () => {
    expect(agentDisplayName("claude-code")).toBe("Claude Code");
    expect(agentDisplayName("cursor-vscode")).toBe("Cursor");
  });

  it("shows an unknown client by the name it gave, and gives none for a nameless one", () => {
    expect(agentDisplayName("my-bot")).toBe("my-bot");
    expect(agentDisplayName(undefined)).toBeUndefined();
  });
});
