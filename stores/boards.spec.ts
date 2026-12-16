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

import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useBoardsStore } from "./boards";

describe("boards store", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("creates a board and returns its ID", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", [{ id: "c1", title: "Todo", cards: [] }]);

    expect(store.boardById(id)).toMatchObject({ id, title: "Trip" });
    expect(store.boardById(id)?.columns).toHaveLength(1);
    expect(store.boardById(id)?.createdAt).toBeInstanceOf(Date);
  });

  it("lists recent boards newest first, without pinned ones", () => {
    const store = useBoardsStore();
    store.boards = [
      { id: "old", title: "Old", columns: [], lastEdited: "2026-01-01T00:00:00Z" },
      { id: "new", title: "New", columns: [], lastEdited: new Date("2026-03-01") },
      { id: "pin", title: "Pin", columns: [], lastEdited: "2026-04-01T00:00:00Z" },
      { id: "none", title: "No date", columns: [] },
    ];
    store.pins = [{ id: "pin", title: "Pin" }];

    expect(store.recentBoards.map((b) => b.id)).toEqual(["new", "old", "none"]);
  });

  it("lists at most five recent boards", () => {
    const store = useBoardsStore();
    for (let i = 0; i < 7; i++) store.createBoard(`Board ${i}`, []);
    expect(store.recentBoards).toHaveLength(5);
  });

  it("pins and unpins a board", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", []);
    store.togglePin(id);
    expect(store.pins).toEqual([{ id, title: "Trip" }]);
    store.togglePin(id);
    expect(store.pins).toEqual([]);
  });

  it("removes a pin whose board no longer exists, but does not add one", () => {
    const store = useBoardsStore();
    store.pins = [{ id: "gone", title: "Gone" }];
    store.togglePin("gone");
    expect(store.pins).toEqual([]);
    store.togglePin("gone");
    expect(store.pins).toEqual([]);
  });
});
