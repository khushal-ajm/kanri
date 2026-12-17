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
import { agentTest } from "../testing";

describe("kanri_list_boards", () => {
  it("lists every board with its columns and card counts, leaving dividers uncounted", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([
      {
        id: "launch",
        title: "Product Launch",
        columns: [
          { id: "todo", title: "Todo", cards: [{ id: "a", name: "Write copy" }, { id: "d", name: "---" }, { id: "b", name: "Fix crash" }] },
          { id: "done", title: "Done", cards: [] },
        ],
      },
      { id: "empty", title: "Reading List", columns: [] },
    ]);

    expect(await call.ok("kanri_list_boards")).toEqual({
      boards: [
        {
          id: "launch",
          title: "Product Launch",
          cardCount: 2,
          columns: [
            { id: "todo", title: "Todo", cardCount: 2 },
            { id: "done", title: "Done", cardCount: 0 },
          ],
        },
        { id: "empty", title: "Reading List", cardCount: 0, columns: [] },
      ],
    });
  });

  it("returns an empty list when there are no boards", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([]);
    expect(await call.ok("kanri_list_boards")).toEqual({ boards: [] });
  });
});
