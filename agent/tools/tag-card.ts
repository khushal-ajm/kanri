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

// Applying and removing a board's existing tags on a card. Neither creates nor
// deletes a tag on the board.

import type { Tag } from "@/types/kanban-types";
import { cardDetail } from "../cards";
import { findBoardTag } from "../lookup";
import { changeCard } from "../writes";
import type { ToolImplementation } from "./tool";

/** Whether a card's tag is the board's tag. Tags saved without an ID match by name, as the card editor does. */
const sameTag = (cardTag: Tag, boardTag: Tag) => (cardTag.id ? cardTag.id === boardTag.id : cardTag.text === boardTag.text);

const changeTags = (
  { cardNumber, version, tagId }: { cardNumber: number; version: string; tagId: string },
  { boards }: Parameters<ToolImplementation<"kanri_tag_card">>[1],
  apply: boolean,
) => {
  let tags: ReturnType<typeof cardDetail>["tags"] = [];
  return changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    const tag = findBoardTag(board, tagId);
    const before = cardDetail(card, board).tags;
    const has = (card.tags ?? []).some((cardTag) => sameTag(cardTag, tag));
    if (has !== apply) {
      boards.mutateCard(board.id, column.id, card.id!, (c) => {
        c.tags = apply ? [...(c.tags ?? []), { ...tag }] : (c.tags ?? []).filter((cardTag) => !sameTag(cardTag, tag));
      });
    }
    tags = cardDetail(card, board).tags;
    return has === apply ? {} : { tags: before };
  }).then(({ previous, ...result }) => ({ ...result, tags, previous }));
};

export const tagCard = ((input, context) => changeTags(input, context, true)) satisfies ToolImplementation<"kanri_tag_card">;

export const untagCard = ((input, context) => changeTags(input, context, false)) satisfies ToolImplementation<"kanri_untag_card">;
