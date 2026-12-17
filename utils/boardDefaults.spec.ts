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
import { createDefaultColumns, defaultColumnTitles } from "./boardDefaults";

describe("default columns of a new board", () => {
  it("are Backlog, Todo, Work in progress and Done", () => {
    expect(defaultColumnTitles).toEqual(["Backlog", "Todo", "Work in progress", "Done"]);
  });

  it("are created empty, in that order, each with its own ID", () => {
    const columns = createDefaultColumns();
    expect(columns.map((c) => c.title)).toEqual(["Backlog", "Todo", "Work in progress", "Done"]);
    expect(columns.every((c) => c.cards.length === 0)).toBe(true);
    expect(new Set(columns.map((c) => c.id)).size).toBe(4);
  });

  it("never share IDs between two boards", () => {
    const first = createDefaultColumns().map((c) => c.id);
    const second = createDefaultColumns().map((c) => c.id);
    expect(first.filter((id) => second.includes(id))).toEqual([]);
  });
});
