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
import { changeCard } from "../writes";
import type { ToolImplementation } from "./tool";

export const addSubtask = (async ({ cardNumber, version, name }, { boards }) => {
  const subtask = { id: generateUniqueID(), name, finished: false };
  const result = await changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    boards.mutateCard(board.id, column.id, card.id!, (c) => {
      c.tasks = [...(c.tasks ?? []), subtask];
    });
    return {};
  });
  return { cardNumber: result.cardNumber, version: result.version, subtask, previous: result.previous };
}) satisfies ToolImplementation<"kanri_add_subtask">;
