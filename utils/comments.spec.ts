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
import { agentDisplayName, hasCommentText, sortComments } from "./comments";

describe("comment rules", () => {
  it("counts a comment as written only when it has more than whitespace", () => {
    expect(hasCommentText("  ok ")).toBe(true);
    expect(hasCommentText(" \n\t ")).toBe(false);
    expect(hasCommentText("")).toBe(false);
  });

  it("sorts comments oldest first, with unreadable dates first, leaving the list alone", () => {
    const list = [
      { id: "b", createdAt: "2026-12-10T09:00:00.000Z" },
      { id: "a", createdAt: new Date("2026-12-01T09:00:00.000Z") },
      { id: "x", createdAt: "not a date" },
    ];
    expect(sortComments(list).map((c) => c.id)).toEqual(["x", "a", "b"]);
    expect(list.map((c) => c.id)).toEqual(["b", "a", "x"]);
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
