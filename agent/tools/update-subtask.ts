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

import { findSubtask } from "../lookup";
import { changeCard } from "../writes";
import type { ToolImplementation } from "./tool";

export const updateSubtask = (async ({ cardNumber, version, subtaskId, name, finished }, { boards }) => {
  let subtask = { id: subtaskId, name: "", finished: false };
  const result = await changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    const current = findSubtask(card, subtaskId);
    const previous: { name?: string; finished?: boolean } = {};
    if (name !== undefined && name !== current.name) previous.name = current.name;
    if (finished !== undefined && finished !== !!current.finished) previous.finished = !!current.finished;

    boards.mutateCard(board.id, column.id, card.id!, (c) => {
      c.tasks = c.tasks!.map((task) => (task.id === subtaskId ? { ...task, name: name ?? task.name, finished: finished ?? !!task.finished } : task));
    });
    const updated = findSubtask(card, subtaskId);
    subtask = { id: subtaskId, name: updated.name, finished: updated.finished };
    return previous;
  });
  return { cardNumber: result.cardNumber, version: result.version, subtask, previous: result.previous };
}) satisfies ToolImplementation<"kanri_update_subtask">;
