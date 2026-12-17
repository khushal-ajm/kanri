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

// How a card's links look to agents: each linked card with where it is, so an
// agent can judge by its project's rules whether a blocker is done.

import type { Card } from "@/types/kanban-types";
import { CardLinkError } from "@/utils/cardLinks";
import { AgentError, type Boards } from "./tools/tool";

/** Runs a store action that checks link rules, turning a broken rule into an error the agent reads. */
export const withLinkRules = <T>(action: () => T): T => {
  try {
    return action();
  } catch (error) {
    if (error instanceof CardLinkError) throw new AgentError(`${error.message}. Nothing was changed.`);
    throw error;
  }
};

/** A linked card and where it is, or that it was deleted. */
const linkedCard = (boards: Boards, number: number) => {
  const found = boards.cardByNumber(number);
  if (!found) return { number, deleted: true as const };
  return {
    number,
    name: found.card.name,
    boardId: found.board.id,
    boardTitle: found.board.title,
    columnTitle: found.column.title,
  };
};

/** The cards a card is blocked by, its parent and its children, as kanri_get_card shows them. */
export const cardLinkDetail = (boards: Boards, card: Card) => ({
  blockedBy: (card.blockedBy ?? []).map((number) => linkedCard(boards, number)),
  parent: card.parent === undefined ? null : linkedCard(boards, card.parent),
  children: card.number === undefined ? [] : boards.childrenOf(card.number).map(({ card: child }) => linkedCard(boards, child.number!)),
});
