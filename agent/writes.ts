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

// The one path every change to an existing card goes through: find the card,
// refuse a stale version, apply the change through the boards store's
// actions, and reply only once the change is saved to disk.

import type { Board, Card, Column } from "@/types/kanban-types";
import { cardVersion } from "./cards";
import { findCard } from "./lookup";
import { AgentError, type Boards } from "./tools/tool";

export const staleVersion = () => new AgentError("card changed since you read it; call kanri_get_card and retry");

/**
 * Changes one card. `mutate` gets the live board, column and card, makes the
 * change through store actions (or throws an AgentError before changing
 * anything), and returns `previous`, the previous value of each field it
 * overwrote, plus anything else the reply should carry.
 */
export const changeCard = async <Change extends { previous: Record<string, unknown> }>(
  store: Boards,
  { cardNumber, version }: { cardNumber: number; version: string },
  mutate: (found: { board: Board; column: Column; card: Card }) => Change,
) => {
  const found = findCard(store, cardNumber);
  if (cardVersion(found.card) !== version) throw staleVersion();
  const { previous, ...reply } = mutate(found);
  // Taken with the reply: an edit made while saving must leave this version stale
  const changed = cardVersion(found.card);
  await store.whenSaved();
  return { cardNumber, version: changed, ...reply, previous };
};

/**
 * A due date as agents send it, as stored: a Date, as the card editor stores
 * it. A date alone means that day in the user's time zone, so it is stored as
 * local midnight.
 */
export const dueDateFromInput = (value: string): Date => {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!day) return new Date(value);
  const [, year, month, date] = day.map(Number) as [number, number, number, number];
  return new Date(year, month - 1, date);
};
