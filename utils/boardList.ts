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

import type { Board } from "@/types/kanban-types";
import { isDivider } from "./cardValues";
import { getSortingFunctionFromString } from "./sorting";

/** The boards whose name contains the search text, in the chosen order. */
export const listBoards = (boards: Board[], search: string, sorting: string, reversed: boolean): Board[] => {
  const text = search.trim().toLowerCase();
  const found = boards.filter((board) => board.title.toLowerCase().includes(text));
  const sorted = getSortingFunctionFromString<Board>(sorting)(found);
  return reversed ? sorted.toReversed() : sorted;
};

/** Counts cards. Dividers ("---") are not cards. */
export const countCards = (board: Board): number =>
  board.columns.reduce((sum, column) => sum + column.cards.filter((card) => !isDivider(card)).length, 0);
