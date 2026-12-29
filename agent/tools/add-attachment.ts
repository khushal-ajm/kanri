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

import { adoptOnto, distinct, firstOf, inTurn, isSame, serializeAttachment } from "../attachments";
import { findCard } from "../lookup";
import type { ToolImplementation } from "./tool";

export const addAttachment = (async ({ cardNumber, attachments }, { boards, agentName }) => {
  const results = await inTurn(async () => {
    const { card } = findCard(boards, cardNumber); // before any file moves
    const existing = attachments.map((sent) => card.attachments?.find((a) => !a.commentId && isSame(a, sent)));
    const fresh = attachments.filter((_, index) => !existing[index]);
    const added = fresh.length === 0 ? [] : await adoptOnto(boards, cardNumber, fresh, ({ board, card }, adopted) => {
      const added = boards.addAttachments(board.id, card.id!, adopted, { addedBy: "agent", agentName });
      return added.length === adopted.length ? added : null;
    });

    const unique = distinct(fresh); // in the order of `added`
    return firstOf(attachments).map((first, index) => {
      const attachment = existing[first] ?? added[unique.indexOf(attachments[first]!)]!;
      return { attachment, created: first === index && !existing[first] };
    });
  });
  await boards.whenSaved();
  return {
    cardNumber,
    attachments: await Promise.all(results.map(async ({ attachment, created }) => ({ ...(await serializeAttachment(attachment)), created }))),
  };
}) satisfies ToolImplementation<"kanri_add_attachment">;
