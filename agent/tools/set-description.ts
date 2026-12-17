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

import { descriptionTooLong, maxDescriptionLength } from "../catalogue";
import { htmlToMarkdown, markdownToHtml } from "../markdown";
import { changeCard } from "../writes";
import { AgentError, type ToolImplementation } from "./tool";

export const setDescription = (({ cardNumber, version, mode, markdown }, { boards }) =>
  changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    const old = card.description ?? "";
    const added = markdownToHtml(markdown);
    const description = mode === "replace" ? added : old + added;
    // The same measure as the input limit: Markdown characters, as the agent reads the description back
    if (mode === "append" && htmlToMarkdown(description).length > maxDescriptionLength) {
      throw new AgentError(`${descriptionTooLong}. Appending this would make it longer; shorten it or replace the description.`);
    }
    // Every card has an ID once the boards are loaded
    boards.mutateCard(board.id, column.id, card.id!, (c) => {
      c.description = description;
    });
    return { previous: { description: htmlToMarkdown(old) } };
  })) satisfies ToolImplementation<"kanri_set_description">;
