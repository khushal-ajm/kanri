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

import type { Component } from "vue";
import type { Card, CardPriority, CardType } from "@/types/kanban-types";
import {
  PhBookmarkSimple,
  PhBug,
  PhCaretDoubleUp,
  PhCaretDown,
  PhCaretUp,
  PhCheckSquare,
  PhEquals,
} from "@phosphor-icons/vue";

/** A divider is a card named `---`: it holds no work, so it has no card number. */
export const isDivider = (card: Pick<Card, "name">) => card.name === "---";

/**
 * Removes the card numbers from boards being imported. They are numbered again
 * when the boards load, after every number already handed out, so an import
 * never collides with existing cards.
 */
export const forgetCardNumbers = (boards: { columns: { cards: Pick<Card, "number">[] }[] }[]) => {
  for (const board of boards) {
    for (const column of board.columns) {
      for (const card of column.cards) delete card.number;
    }
  }
};

export interface CardFieldOption<T> {
  value: T;
  icon: Component;
  color: string;
}

export const CARD_TYPES: CardFieldOption<CardType>[] = [
  { value: "story", icon: PhBookmarkSimple, color: "#16a34a" },
  { value: "task", icon: PhCheckSquare, color: "#2563eb" },
  { value: "bug", icon: PhBug, color: "#dc2626" },
];

export const CARD_PRIORITIES: CardFieldOption<CardPriority>[] = [
  { value: "urgent", icon: PhCaretDoubleUp, color: "#dc2626" },
  { value: "high", icon: PhCaretUp, color: "#ea580c" },
  { value: "medium", icon: PhEquals, color: "#ca8a04" },
  { value: "low", icon: PhCaretDown, color: "#2563eb" },
];
