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

// Finding the board, column or card an agent named. Each lookup throws an
// AgentError that names what was not found and which tool lists the real ones.

import type { useBoardsStore } from "@/stores/boards";
import type { Board, Card, Column, Tag, Task } from "@/types/kanban-types";
import { AgentError } from "./tools/tool";

type Boards = ReturnType<typeof useBoardsStore>;

export const unknownBoard = (boardId: string) =>
  new AgentError(`No board with ID "${boardId}". Call kanri_list_boards to see board IDs.`);

export const unknownColumn = (columnId: string, board?: Board) =>
  new AgentError(
    board
      ? `No column with ID "${columnId}" on board "${board.title}" (${board.id}). Call kanri_get_board or kanri_list_boards to see its column IDs.`
      : `No column with ID "${columnId}". Call kanri_list_boards to see column IDs.`,
  );

export const unknownCard = (cardNumber: number) =>
  new AgentError(`No card #${cardNumber}. Call kanri_search_cards or kanri_get_board to find card numbers.`);

export const unknownSubtask = (subtaskId: string, card: Card) =>
  new AgentError(`No subtask with ID "${subtaskId}" on card #${card.number}. Call kanri_get_card to see its subtask IDs.`);

export const unknownTag = (tagId: string, board: Board) =>
  new AgentError(
    `No tag with ID "${tagId}" on board "${board.title}" (${board.id}). Call kanri_get_board to see its tag IDs. Agents can't create tags.`,
  );

export const findBoard = (boards: Boards, boardId: string): Board => {
  const board = boards.boards.find((b) => b.id === boardId);
  if (!board) throw unknownBoard(boardId);
  return board;
};

export const findColumn = (board: Board, columnId: string): Column => {
  const column = board.columns.find((c) => c.id === columnId);
  if (!column) throw unknownColumn(columnId, board);
  return column;
};

/** Finds a column on any board. */
export const findColumnAnywhere = (boards: Boards, columnId: string): { board: Board; column: Column } => {
  for (const board of boards.boards) {
    const column = board.columns.find((c) => c.id === columnId);
    if (column) return { board, column };
  }
  throw unknownColumn(columnId);
};

/** Finds a card by its card number, with the board and column it sits in (live store objects). */
export const findCard = (boards: Boards, cardNumber: number): { board: Board; column: Column; card: Card } => {
  const found = boards.cardByNumber(cardNumber);
  if (!found) throw unknownCard(cardNumber);
  return found;
};

/** Finds a subtask on a card by its ID. */
export const findSubtask = (card: Card, subtaskId: string): Task => {
  const subtask = card.tasks?.find((task) => task.id === subtaskId);
  if (!subtask) throw unknownSubtask(subtaskId, card);
  return subtask;
};

/** Finds one of the board's own tags by its ID. */
export const findBoardTag = (board: Board, tagId: string): Tag => {
  const tag = board.globalTags?.find((t) => t.id === tagId);
  if (!tag) throw unknownTag(tagId, board);
  return tag;
};
