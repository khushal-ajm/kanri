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

import type { Card } from "@/types/kanban-types";
import { generateUniqueID } from "@/utils/idGenerator";
import { cardDetail, cardVersion } from "../cards";
import { journeyDetail } from "../journey";
import { cardLinkDetail, withLinkRules } from "../links";
import { findBoard, findColumn } from "../lookup";
import { markdownToHtml } from "../markdown";
import { dueDateFromInput } from "../writes";
import type { ToolImplementation } from "./tool";

export const createCard = (async (input, { boards }) => {
  const board = findBoard(boards, input.boardId);
  const column = findColumn(board, input.columnId);

  // The same fields a card added from a column gets
  const card: Card = {
    id: generateUniqueID(),
    name: input.name,
    description: input.description ? markdownToHtml(input.description) : "",
    color: input.color ?? "",
    tasks: [],
    dueDate: input.dueDate ? dueDateFromInput(input.dueDate) : null,
    isDueDateCounterRelative: false,
    isDueDateCompleted: false,
    tags: [],
  };
  if (input.cardType) card.type = input.cardType;
  if (input.priority) card.priority = input.priority;
  if (input.blockedBy?.length) card.blockedBy = input.blockedBy;
  if (input.parent !== undefined) card.parent = input.parent;

  withLinkRules(() => boards.createCard(board.id, column.id, card));
  await boards.whenSaved();

  // The store keeps its own reactive copy: read the card back from there
  const created = column.cards.find((c) => c.id === card.id)!;
  return {
    cardNumber: created.number!,
    version: cardVersion(created),
    card: { ...cardDetail(created, board), ...cardLinkDetail(boards, created), journey: journeyDetail(created, column, board) },
    board: { id: board.id, title: board.title },
    column: { id: column.id, title: column.title },
  };
}) satisfies ToolImplementation<"kanri_create_card">;
