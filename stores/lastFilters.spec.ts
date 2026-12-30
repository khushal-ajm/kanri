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
import { useLastFiltersStore } from "./lastFilters";

const disk = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      return disk.data[key];
    }
    async set(key: string, value: unknown) {
      disk.data[key] = JSON.parse(JSON.stringify(value));
    }
  },
}));

const bugs = { text: "", conditions: [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }] };

beforeEach(() => {
  disk.data = {};
  setActivePinia(createPinia());
});

it("offers the last filter again after a restart", async () => {
  await useLastFiltersStore().remember("a", bugs);
  setActivePinia(createPinia());
  const store = useLastFiltersStore();
  await store.load(["a", "b"]);
  expect(store.filters).toEqual({ a: bugs });
});

it("forgets boards that are gone and filters it can't read", async () => {
  disk.data.lastFilters = { gone: bugs, a: { text: 5 } };
  const store = useLastFiltersStore();
  await store.load(["a"]);
  expect(store.filters).toEqual({});
});
