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
import { CARD_PRIORITY_VALUES, CARD_TYPE_VALUES } from "./cardValues";
import {
  PhBookmarkSimple,
  PhBug,
  PhCaretDoubleUp,
  PhCaretDown,
  PhCaretUp,
  PhCheckSquare,
  PhEquals,
} from "@phosphor-icons/vue";

export { isDivider } from "./cardValues";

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

type Look = Omit<CardFieldOption<never>, "value">;

const typeLooks: Record<CardType, Look> = {
  story: { icon: PhBookmarkSimple, color: "#16a34a" },
  task: { icon: PhCheckSquare, color: "#2563eb" },
  bug: { icon: PhBug, color: "#dc2626" },
};

const priorityLooks: Record<CardPriority, Look> = {
  urgent: { icon: PhCaretDoubleUp, color: "#dc2626" },
  high: { icon: PhCaretUp, color: "#ea580c" },
  medium: { icon: PhEquals, color: "#ca8a04" },
  low: { icon: PhCaretDown, color: "#2563eb" },
};

export const CARD_TYPES: CardFieldOption<CardType>[] = CARD_TYPE_VALUES.map((value) => ({ value, ...typeLooks[value] }));

export const CARD_PRIORITIES: CardFieldOption<CardPriority>[] = CARD_PRIORITY_VALUES.map((value) => ({ value, ...priorityLooks[value] }));
