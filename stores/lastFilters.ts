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

import { defineStore } from "pinia";
import { useTauriStore } from "@/stores/tauriStore";
import { kanriFilterSchema } from "@/types/json-schemas";
import type { BoardFilter } from "@/utils/cardFilter";

/** The filter each board had last, by board ID, offered again after a restart. Not part of an export. */
export const useLastFiltersStore = defineStore("lastFilters", {
  state: () => ({ filters: {} as Record<string, BoardFilter> }),
  actions: {
    /** Reads what was saved, leaving out boards that are gone and filters that can't be read. */
    async load(boardIds: string[]) {
      const saved = (await useTauriStore().store.get<Record<string, unknown>>("lastFilters")) ?? {};
      this.filters = Object.fromEntries(
        boardIds.flatMap((id) => {
          const filter = kanriFilterSchema.safeParse(saved[id]);
          return filter.success ? [[id, filter.data] as const] : [];
        }),
      );
    },
    async remember(boardId: string, filter: BoardFilter) {
      this.filters[boardId] = filter;
      await useTauriStore().store.set("lastFilters", this.filters);
    },
  },
});
