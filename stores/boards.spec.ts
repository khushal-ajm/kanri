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
});
