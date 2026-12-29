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

// Attachments as agents see them, and taking over the files the helper staged.

import type { NewAttachment } from "@/stores/boards";
import type { Attachment, Card } from "@/types/kanban-types";
import { adoptStagedFile, attachmentsTidied, discardFile, fileExists, filePath } from "@/utils/attachmentFiles";
import type { StagedAttachment } from "./attachment-input";
import { isoDate } from "./cards";
import { unknownCard } from "./lookup";
import { AgentError, type Boards } from "./tools/tool";

/** An attachment, with the path of Kanri's copy. */
export const serializeAttachment = async (live: Attachment) => {
  // A copy, so the reply is of one moment even if the user changes it meanwhile
  const attachment = { ...live };
  return {
    id: attachment.id,
    kind: attachment.kind,
    name: attachment.name,
    commentId: attachment.commentId ?? null,
    addedBy: attachment.addedBy,
    agentName: attachment.agentName ?? null,
    createdAt: isoDate(attachment.createdAt),
    ...(attachment.kind === "link"
      ? { url: attachment.url! }
      : { size: attachment.size ?? null, path: await filePath(attachment), missing: !(await fileExists(attachment)) }),
  };
};

export const serializeAttachments = (card: Card) => Promise.all((card.attachments ?? []).map(serializeAttachment));

/** Whether an attachment on a card is the one an agent is sending. */
export const isSame = (existing: Attachment, sent: StagedAttachment) =>
  "url" in sent
    ? existing.url === sent.url
    : existing.sha256 === sent.sha256 && existing.name === (sent.name ?? sent.fileName);

const keyOf = (sent: StagedAttachment) => ("url" in sent ? sent.url : JSON.stringify([sent.sha256, sent.name ?? sent.fileName]));

/** Where each item of a call first appears in it, so that repeats are added once. */
export const firstOf = (sent: readonly StagedAttachment[]) => {
  const keys = sent.map(keyOf);
  return keys.map((key) => keys.indexOf(key));
};

/** The items of a call, each once. */
export const distinct = (sent: readonly StagedAttachment[]) => {
  const first = firstOf(sent);
  return sent.filter((_, index) => first[index] === index);
};

const turnLimitMs = 15_000;
let turn: Promise<unknown> = Promise.resolve();

/**
 * Runs one at a time. Adopting files takes a while, and a retry that arrives
 * meanwhile must see what the first call added. A call that never settles holds
 * the others up for 15 seconds only. Tidying is waited for first, so that wait
 * doesn't count against a call's turn.
 */
export const inTurn = async <T>(task: () => Promise<T>): Promise<T> => {
  await attachmentsTidied;
  const previous = turn;
  const run = previous.then(task);
  // The limit starts when this call does
  turn = previous.then(
    () =>
      new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, turnLimitMs);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        run.then(done, done);
      }),
  );
  return run;
};

/** Moves every staged file into place, or none. */
export const adoptAll = async (items: readonly StagedAttachment[]): Promise<NewAttachment[]> => {
  await attachmentsTidied;
  const adopted: NewAttachment[] = [];
  try {
    for (const item of items) {
      if ("url" in item) {
        adopted.push({ kind: "link", ...item });
        continue;
      }
      const { stagingId, fileName, size, sha256, name } = item;
      adopted.push({ kind: "file", ...(await adoptStagedFile({ fileId: stagingId, fileName, size })), sha256, name });
    }
    return adopted;
  } catch (error) {
    console.error("Could not take over an agent's file:", error);
    await discardAll(adopted);
    throw new AgentError("Kanri couldn't store the attached files. Nothing was saved. Retry once; if it fails again, tell the user.");
  }
};

/** Deletes adopted files that ended up on no card. */
export const discardAll = async (items: readonly NewAttachment[]) => {
  for (const item of items) if (item.kind === "file") await discardFile(item.fileId);
};

/**
 * Adopts the files of a call and keeps each item once. Repeats are adopted too,
 * so a missing file still fails the call, and are then deleted.
 */
export const adoptDistinct = async (sent: readonly StagedAttachment[]) => {
  const adopted = await adoptAll(sent);
  const first = firstOf(sent);
  await discardAll(adopted.filter((_, index) => first[index] !== index));
  return adopted.filter((_, index) => first[index] === index);
};

/**
 * Adopts files for a card. `attach` gets the card as it is once they are in
 * place, as the user may have moved or deleted it meanwhile, and returns null
 * when it could not add them. Then, or when it throws, the files are deleted.
 */
export const adoptOnto = async <T>(
  boards: Boards,
  cardNumber: number,
  sent: readonly StagedAttachment[],
  attach: (found: NonNullable<ReturnType<Boards["cardByNumber"]>>, adopted: NewAttachment[]) => T | null,
): Promise<T> => {
  const adopted = await adoptDistinct(sent);
  try {
    const found = boards.cardByNumber(cardNumber);
    const result = found ? attach(found, adopted) : null;
    if (result === null) throw unknownCard(cardNumber);
    return result;
  } catch (error) {
    await discardAll(adopted);
    throw error;
  }
};
