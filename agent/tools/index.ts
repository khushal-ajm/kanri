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

// Every tool in the catalogue maps to its implementation here. The type makes
// a catalogue entry without an implementation a compile error.

import type { ToolName } from "../catalogue";
import { addAttachment } from "./add-attachment";
import { createBoard } from "./create-board";
import { createCard } from "./create-card";
import { addComment } from "./add-comment";
import { createTag } from "./create-tag";
import { addSubtask } from "./add-subtask";
import { getBoard } from "./get-board";
import { getCard } from "./get-card";
import { listBoards } from "./list-boards";
import { moveCard } from "./move-card";
import { recordDeployment } from "./record-deployment";
import { searchCards } from "./search-cards";
import { setDescription } from "./set-description";
import { updateSubtask } from "./update-subtask";
import { tagCard, untagCard } from "./tag-card";
import type { ToolImplementation } from "./tool";
import { updateCard } from "./update-card";

export const tools = {
  kanri_list_boards: listBoards,
  kanri_get_board: getBoard,
  kanri_get_card: getCard,
  kanri_search_cards: searchCards,
  kanri_create_board: createBoard,
  kanri_create_card: createCard,
  kanri_set_description: setDescription,
  kanri_add_subtask: addSubtask,
  kanri_update_subtask: updateSubtask,
  kanri_create_tag: createTag,
  kanri_tag_card: tagCard,
  kanri_untag_card: untagCard,
  kanri_add_comment: addComment,
  kanri_add_attachment: addAttachment,
  kanri_record_deployment: recordDeployment,
  kanri_update_card: updateCard,
  kanri_move_card: moveCard,
} satisfies { [N in ToolName]: ToolImplementation<N> };

/** What a tool returns as its structured content. */
export type ToolOutput<N extends ToolName> = Awaited<ReturnType<(typeof tools)[N]>>;
