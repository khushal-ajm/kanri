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

import { cardDetail, cardVersion } from "../cards";
import { journeyDetail } from "../journey";
import { cardLinkDetail } from "../links";
import { findCard } from "../lookup";
import type { ToolImplementation } from "./tool";

export const getCard = (({ cardNumber }, { boards }) => {
  const { board, column, card } = findCard(boards, cardNumber);
  return {
    card: { ...cardDetail(card, board), ...cardLinkDetail(boards, card), journey: journeyDetail(card, column, board) },
    board: { id: board.id, title: board.title },
    column: { id: column.id, title: column.title },
    version: cardVersion(card),
  };
}) satisfies ToolImplementation<"kanri_get_card">;
