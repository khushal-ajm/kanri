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

import type { Board, Card, Column, Tag } from "@/types/kanban-types";
import { isDivider } from "@/utils/cardValues";
import { isBoardTag, searchableText } from "@/utils/cardText";
import { maxSearchPage } from "../catalogue";
import { cardSummary } from "../cards";
import { findBoard, findColumn, findColumnAnywhere } from "../lookup";
import { AgentError, type ToolImplementation } from "./tool";

const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A filter bound in milliseconds. A date alone covers that whole day in the user's time zone. */
const bound = (value: string, end: boolean) => {
  const day = dateOnly.exec(value);
  if (!day) return new Date(value).getTime();
  const [, year, month, date] = day.map(Number) as [number, number, number, number];
  return end ? new Date(year, month - 1, date + 1).getTime() - 1 : new Date(year, month - 1, date).getTime();
};

const encodeCursor = (offset: number) => btoa(JSON.stringify({ offset }));

const decodeCursor = (cursor: string) => {
  try {
    const { offset } = JSON.parse(atob(cursor));
    if (Number.isInteger(offset) && offset >= 0) return offset as number;
  } catch {
    // Falls through to the error below
  }
  throw new AgentError("Invalid cursor. Pass the nextCursor of the previous page, or search again without a cursor.");
};

export const searchCards = ((input, { boards }) => {
  let scope: { board: Board; columns: Column[] }[] = boards.boards.map((board) => ({ board, columns: board.columns }));
  if (input.boardId) {
    const board = findBoard(boards, input.boardId);
    scope = [{ board, columns: input.columnId ? [findColumn(board, input.columnId)] : board.columns }];
  } else if (input.columnId) {
    const { board, column } = findColumnAnywhere(boards, input.columnId);
    scope = [{ board, columns: [column] }];
  }

  // A tag filter means the tags, on the boards searched, with that ID or name
  let wantedTags: Map<Board, Tag[]> | undefined;
  if (input.tag) {
    const wanted = input.tag.toLowerCase();
    wantedTags = new Map(
      scope.map(({ board }) => [
        board,
        (board.globalTags ?? []).filter((tag) => tag.id === input.tag || tag.text.toLowerCase() === wanted),
      ]),
    );
    if (![...wantedTags.values()].some((tags) => tags.length > 0)) {
      throw new AgentError(`No tag with ID or name "${input.tag}" on the boards searched. Call kanri_get_board to see a board's tags.`);
    }
  }

  const text = input.text?.toLowerCase();
  const dueFrom = input.dueFrom ? bound(input.dueFrom, false) : undefined;
  const dueTo = input.dueTo ? bound(input.dueTo, true) : undefined;
  const matches = (card: Card, board: Board) => {
    if (isDivider(card)) return false;
    if (input.cardType && card.type !== input.cardType) return false;
    if (input.priority && card.priority !== input.priority) return false;
    if (wantedTags) {
      const tags = wantedTags.get(board) ?? [];
      if (!card.tags?.some((cardTag) => tags.some((tag) => isBoardTag(cardTag, tag)))) return false;
    }
    if (dueFrom !== undefined || dueTo !== undefined) {
      const due = card.dueDate ? new Date(card.dueDate).getTime() : Number.NaN;
      if (Number.isNaN(due)) return false;
      if (dueFrom !== undefined && due < dueFrom) return false;
      if (dueTo !== undefined && due > dueTo) return false;
    }
    if (text && !searchableText(card).toLowerCase().includes(text)) return false;
    return true;
  };

  const found = scope.flatMap(({ board, columns }) =>
    columns.flatMap((column) =>
      column.cards.filter((card) => matches(card, board)).map((card) => ({
        ...cardSummary(card, board),
        board: { id: board.id, title: board.title },
        column: { id: column.id, title: column.title },
      })),
    ),
  );

  const offset = input.cursor ? decodeCursor(input.cursor) : 0;
  const end = offset + (input.limit ?? maxSearchPage);
  return {
    cards: found.slice(offset, end),
    total: found.length,
    nextCursor: end < found.length ? encodeCursor(end) : null,
  };
}) satisfies ToolImplementation<"kanri_search_cards">;
