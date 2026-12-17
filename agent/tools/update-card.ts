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
import { cardDetail } from "../cards";
import { withLinkRules } from "../links";
import { changeCard, dueDateFromInput } from "../writes";
import type { ToolImplementation } from "./tool";

const fields = ["name", "cardType", "priority", "dueDate", "isDueDateCompleted", "color"] as const;
type Field = (typeof fields)[number];

export const updateCard = (({ cardNumber, version, ...patch }, { boards }) =>
  changeCard(boards, { cardNumber, version }, ({ board, column, card }) => {
    const before = cardDetail(card, board);
    const previous: Partial<Pick<typeof before, Field>> = {};
    for (const field of fields) {
      if (patch[field] !== undefined) Object.assign(previous, { [field]: before[field] });
    }
    const { blockedBy, parent } = patch;
    const previousLinks: { blockedBy?: number[]; parent?: number | null } = {};
    if (blockedBy !== undefined) previousLinks.blockedBy = [...(card.blockedBy ?? [])];
    if (parent !== undefined) previousLinks.parent = card.parent ?? null;
    // Links first: a broken link rule must leave the whole card unchanged
    if (blockedBy !== undefined || parent !== undefined) {
      withLinkRules(() => boards.setCardLinks(board.id, column.id, card.id!, { blockedBy, parent }));
    }

    boards.mutateCard(board.id, column.id, card.id!, (c: Card) => {
      if (patch.name !== undefined) c.name = patch.name;
      if (patch.cardType !== undefined) c.type = patch.cardType ?? undefined;
      if (patch.priority !== undefined) c.priority = patch.priority ?? undefined;
      if (patch.dueDate !== undefined) c.dueDate = patch.dueDate === null ? null : dueDateFromInput(patch.dueDate);
      if (patch.isDueDateCompleted !== undefined) c.isDueDateCompleted = patch.isDueDateCompleted;
      if (patch.color !== undefined) c.color = patch.color ?? "";
    });
    return { previous: { ...previous, ...previousLinks } };
  })) satisfies ToolImplementation<"kanri_update_card">;
