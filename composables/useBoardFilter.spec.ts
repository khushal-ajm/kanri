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

import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";
import { useLastFiltersStore } from "@/stores/lastFilters";
import type { Board } from "@/types/kanban-types";
import { useBoardFilter } from "./useBoardFilter";

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get() {}
    async set() {}
  },
}));

beforeEach(() => setActivePinia(createPinia()));

it("offers saved filters without the tags that were deleted since", () => {
  const byTag = { text: "", conditions: [{ field: "tag" as const, not: false, values: ["gone"], match: "any" as const }] };
  const board = ref<Board | null>({
    id: "b",
    title: "Board",
    columns: [{ id: "c", title: "Todo", cards: [{ name: "Card" }] }],
    savedFilters: [{ id: "f", name: "Release", text: "crash", conditions: byTag.conditions }],
  });
  useLastFiltersStore().filters = { b: byTag };

  const scope = effectScope();
  const filter = scope.run(() => useBoardFilter(board))!;
  expect(filter.saved.value).toEqual([{ id: "f", name: "Release", text: "crash", conditions: [] }]);
  // Nothing is left of the last one, so using it would do nothing
  expect(filter.last.value).toBeUndefined();
  scope.stop();
});

it("remembers a board's last filter when another board is opened before the debounce", async () => {
  const board = ref<Board | null>({
    id: "quick-a",
    title: "A",
    columns: [{ id: "c", title: "Todo", cards: [{ name: "Card" }] }],
  });
  const scope = effectScope();
  const filter = scope.run(() => useBoardFilter(board))!;
  filter.setText("crash");
  await nextTick();
  board.value = { id: "quick-b", title: "B", columns: [] };
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(useLastFiltersStore().filters["quick-a"]).toEqual({ text: "crash", conditions: [] });
  expect(useLastFiltersStore().filters["quick-b"]).toBeUndefined();
  scope.stop();
});
