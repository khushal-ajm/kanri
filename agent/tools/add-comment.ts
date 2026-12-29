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

import type { Card, CardComment } from "@/types/kanban-types";
import { commentAttachments } from "@/utils/attachments";
import type { StagedAttachment } from "../attachment-input";
import { adoptOnto, distinct, inTurn, isSame, serializeAttachment } from "../attachments";
import { serializeComment } from "../cards";
import { findCard } from "../lookup";
import type { ToolImplementation } from "./tool";

/** How long a repeated comment with the same files counts as a retry. */
const retryWindowMs = 10 * 60_000;

const retriedComment = (card: Card, text: string, sent: readonly StagedAttachment[], agentName?: string) =>
  card.comments?.find((comment) => {
    if (comment.author !== "agent" || comment.agentName !== agentName || comment.text !== text) return false;
    if (Date.now() - new Date(comment.createdAt).getTime() > retryWindowMs) return false;
    const files = commentAttachments(card, comment.id);
    return files.length === sent.length && sent.every((item) => files.some((file) => isSame(file, item)));
  });

/** Taken before waiting on anything, as the user may remove the comment meanwhile. */
const snapshot = (card: Card, comment: CardComment, created: boolean) => ({
  comment: serializeComment(comment),
  files: commentAttachments(card, comment.id),
  created,
});

// Comments are left out of the card's version, so commenting never makes an
// agent's next change to the card fail; for the same reason this needs no version.
export const addComment = (async ({ cardNumber, text, attachments = [] }, { boards, agentName }) => {
  const comment = { author: "agent" as const, agentName, text };
  if (attachments.length === 0) {
    const { board, column, card } = findCard(boards, cardNumber);
    const added = serializeComment(boards.addComment(board.id, column.id, card.id!, comment)!);
    await boards.whenSaved();
    return { cardNumber, comment: added };
  }

  const sent = distinct(attachments);
  const result = await inTurn(async () => {
    const { card } = findCard(boards, cardNumber); // before any file moves
    const retried = retriedComment(card, text, sent, agentName);
    if (retried) return snapshot(card, retried, false);

    return adoptOnto(boards, cardNumber, attachments, ({ board, column, card }, adopted) => {
      const added = boards.addComment(board.id, column.id, card.id!, { ...comment, attachments: adopted });
      return added && snapshot(findCard(boards, cardNumber).card, added, true);
    });
  });
  // A retry waits too: the first call's comment may not be on disk yet
  await boards.whenSaved();
  return {
    cardNumber,
    comment: result.comment,
    created: result.created,
    attachments: await Promise.all(result.files.map(serializeAttachment)),
  };
}) satisfies ToolImplementation<"kanri_add_comment">;
