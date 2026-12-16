/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00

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
import { countCards, listBoards } from "./boardList";

const boards = [
  { id: "1", title: "Trip", createdAt: "2026-01-01", lastEdited: "2026-03-03", columns: [] },
  { id: "2", title: "garden", createdAt: "2026-01-02", lastEdited: "2026-03-01", columns: [] },
  { id: "3", title: "Road trip", createdAt: "2026-01-03", lastEdited: "2026-03-02", columns: [] },
];
const ids = (...args: [string, string, boolean]) => listBoards(boards, ...args).map((board) => board.id).join("");

describe("the list of boards", () => {
  it("sorts in each order, and in reverse", () => {
    expect(ids("", "createdAt", false)).toBe("321");
    expect(ids("", "createdAt", true)).toBe("123");
    expect(ids("", "lastEdited", false)).toBe("132");
    expect(ids("", "alphabetical", false)).toBe("231");
  });

  it("searches names, ignoring case and spaces around the text", () => {
    expect(ids(" TRIP ", "createdAt", false)).toBe("31");
    expect(ids("nothing", "createdAt", false)).toBe("");
  });

  it("counts cards but not dividers", () => {
    const cards = ["One", "---", "Two"].map((name) => ({ name }));
    const columns = [{ id: "a", title: "A", cards }, { id: "b", title: "B", cards: [] }];
    expect(countCards({ id: "1", title: "Trip", columns })).toBe(2);
  });
});
