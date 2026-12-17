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

import { serializeComment } from "../cards";
import { findCard } from "../lookup";
import type { ToolImplementation } from "./tool";

// Comments are left out of the card's version, so commenting never makes an
// agent's next change to the card fail; for the same reason this needs no version.
export const addComment = (async ({ cardNumber, text }, { boards, agentName }) => {
  const { board, column, card } = findCard(boards, cardNumber);
  const comment = boards.addComment(board.id, column.id, card.id!, { author: "agent", agentName, text })!;
  await boards.whenSaved();
  return { cardNumber, comment: serializeComment(comment) };
}) satisfies ToolImplementation<"kanri_add_comment">;
