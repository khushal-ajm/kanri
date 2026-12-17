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

import { findColumn } from "../lookup";
import { changeCard } from "../writes";
import { AgentError, type ToolImplementation } from "./tool";

export const moveCard = (({ cardNumber, version, columnId, position }, { boards }) =>
  changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    if (!board.columns.some((c) => c.id === columnId)) {
      const elsewhere = boards.boards.find((b) => b.id !== board.id && b.columns.some((c) => c.id === columnId));
      if (elsewhere) {
        throw new AgentError(
          `Column "${columnId}" is on board "${elsewhere.title}", but card #${cardNumber} is on board "${board.title}" (${board.id}). ` +
            "Cards can only move to a column on their own board.",
        );
      }
    }
    const target = findColumn(board, columnId);
    const previous = {
      column: { id: column.id, title: column.title },
      position: column.cards.indexOf(card),
    };
    boards.moveCard(board.id, board.id, column.id, target.id, card.id!, position);
    return { previous };
  })) satisfies ToolImplementation<"kanri_move_card">;
