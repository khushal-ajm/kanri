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

// The one write path for tools that change an existing card: find the card,
// refuse a stale version, apply the change through the boards store's
// actions, and reply only once the change is on disk.

import type { useBoardsStore } from "@/stores/boards";
import type { Board, Card, Column } from "@/types/kanban-types";
import { cardVersion } from "./cards";
import { findCard } from "./lookup";
import { AgentError } from "./tools/tool";

type Boards = ReturnType<typeof useBoardsStore>;

export const staleVersion = "card changed since you read it; call kanri_get_card and retry";

/**
 * Changes the card `cardNumber`, if it still has `version`. `mutate` applies
 * the change through store actions and returns the values it replaced.
 * A stale version writes nothing.
 */
export const changeCard = async <Previous extends Record<string, unknown>>(
  store: Boards,
  { cardNumber, version }: { cardNumber: number; version: string },
  mutate: (found: { board: Board; column: Column; card: Card }) => Previous,
) => {
  const found = findCard(store, cardNumber);
  if (cardVersion(found.card) !== version) throw new AgentError(staleVersion);
  const previous = mutate(found);
  await store.whenSaved();
  return { cardNumber, version: cardVersion(found.card), previous };
};

/**
 * A due date as agents send it, as stored. A date alone means that day in
 * the user's time zone, so it is stored as local midnight.
 */
export const dueDateFromInput = (value: string): string => {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!day) return new Date(value).toISOString();
  const [, year, month, date] = day.map(Number) as [number, number, number, number];
  return new Date(year, month - 1, date).toISOString();
};
