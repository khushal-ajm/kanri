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

import { generateUniqueID } from "@/utils/idGenerator";
import { createDefaultColumns } from "@/utils/boardDefaults";
import { findBoard } from "../lookup";
import type { ToolImplementation } from "./tool";

export const createBoard = (async ({ title, columns }, { boards }) => {
  const boardId = boards.createBoard(
    title,
    columns ? columns.map((columnTitle) => ({ id: generateUniqueID(), title: columnTitle, cards: [] })) : createDefaultColumns(),
  );
  await boards.whenSaved();
  const board = findBoard(boards, boardId);
  return {
    board: {
      id: board.id,
      title: board.title,
      columns: board.columns.map((column) => ({ id: column.id, title: column.title })),
    },
  };
}) satisfies ToolImplementation<"kanri_create_board">;
