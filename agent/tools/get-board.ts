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

import { countCards } from "@/utils/boardList";
import { boardTags, cardSummary } from "../cards";
import { findBoard } from "../lookup";
import { AgentError, type ToolImplementation } from "./tool";

/** Above this many cards a board read would swamp the agent's context. */
export const maxBoardCards = 300;

export const getBoard = (({ boardId }, { boards }) => {
  const board = findBoard(boards, boardId);
  const cardCount = countCards(board);
  if (cardCount > maxBoardCards) {
    throw new AgentError(
      `Board "${board.title}" has ${cardCount} cards, more than the ${maxBoardCards} a board read returns. ` +
        `Use kanri_search_cards with boardId "${board.id}" (and a column, tag or text filter) instead.`,
    );
  }
  return {
    board: { id: board.id, title: board.title },
    tags: boardTags(board),
    cardCount,
    columns: board.columns.map((column) => ({
      id: column.id,
      title: column.title,
      cards: column.cards.map((card) => cardSummary(card, board)),
    })),
  };
}) satisfies ToolImplementation<"kanri_get_board">;
