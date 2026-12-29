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

// How cards look to agents. Every reply builds cards through here, so every
// field is always present, even on old cards saved before the field existed,
// and tags carry their names alongside their IDs.

import type { Board, Card, CardComment, Tag } from "@/types/kanban-types";
import { isDivider } from "@/utils/cardValues";
import { sortComments } from "@/utils/comments";
import { htmlToMarkdown, htmlToText } from "./markdown";

/** A date as ISO 8601, or null when there is none or it can't be read. */
export const isoDate = (value: Date | string | null | undefined): string | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** A board's tag, as agents see it. */
export const serializeTag = (tag: Tag) => ({ id: tag.id ?? null, name: tag.text, color: tag.color ?? null });

/**
 * Whether a card's tag is the board's tag. Tags saved without an ID match by
 * name, as the card editor does.
 */
export const isBoardTag = (cardTag: Tag, boardTag: Tag) =>
  cardTag.id ? cardTag.id === boardTag.id : cardTag.text === boardTag.text;

/** The board's tags, as agents see them. */
export const boardTags = (board: Board) => (board.globalTags ?? []).map(serializeTag);

/** A card's tags, named as the board currently names them. */
const cardTags = (card: Card, board: Board) =>
  (card.tags ?? []).map((tag) => {
    const current = tag.id ? board.globalTags?.find((boardTag) => boardTag.id === tag.id) : undefined;
    return serializeTag(current ?? tag);
  });

const subtasks = (card: Card) =>
  (card.tasks ?? []).map((task) => ({ id: task.id ?? null, name: task.name, finished: !!task.finished }));

/** A comment, as agents see it. */
export const serializeComment = (comment: CardComment) => ({
  id: comment.id,
  author: comment.author,
  agentName: comment.agentName ?? null,
  text: comment.text,
  createdAt: isoDate(comment.createdAt),
  editedAt: isoDate(comment.editedAt),
});

/** Oldest first. */
const comments = (card: Card) => sortComments(card.comments ?? []).map(serializeComment);

/** The short form of a card used in board reads and search results: no description. */
export const cardSummary = (card: Card, board: Board) => {
  const tasks = subtasks(card);
  return {
    number: card.number ?? null,
    name: card.name,
    isDivider: isDivider(card),
    cardType: card.type ?? null,
    priority: card.priority ?? null,
    dueDate: isoDate(card.dueDate),
    isDueDateCompleted: !!card.isDueDateCompleted,
    tags: cardTags(card, board).map((tag) => tag.name),
    subtasks: { finished: tasks.filter((task) => task.finished).length, total: tasks.length },
    blockedBy: card.blockedBy ?? [],
    parent: card.parent ?? null,
    attachmentCount: card.attachments?.length ?? 0,
  };
};

/** Every field of a card, with its description as Markdown. */
export const cardDetail = (card: Card, board: Board) => ({
  number: card.number ?? null,
  name: card.name,
  isDivider: isDivider(card),
  cardType: card.type ?? null,
  priority: card.priority ?? null,
  dueDate: isoDate(card.dueDate),
  isDueDateCounterRelative: !!card.isDueDateCounterRelative,
  isDueDateCompleted: !!card.isDueDateCompleted,
  color: card.color || null,
  description: htmlToMarkdown(card.description ?? ""),
  tags: cardTags(card, board),
  subtasks: subtasks(card),
  comments: comments(card),
});

/** The text a search matches against: name, description, subtask names and attachment names. */
export const searchableText = (card: Card) =>
  [
    card.name,
    htmlToText(card.description ?? ""),
    ...(card.tasks ?? []).map((task) => task.name),
    ...(card.attachments ?? []).map(({ name }) => name),
  ].join("\n");

/** cyrb53: a fast, well-mixed 53-bit string hash. Not cryptographic, and needn't be. */
const hash53 = (text: string) => {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

/**
 * The card's version: a hash of its own content, not its position, so moving
 * a card keeps its version and changing any field changes it. The journey and
 * attachments are left out, like comments: adding a file, or recording a
 * deployment or a step, doesn't make another change to the card stale. Fields are
 * normalised first, so a field missing on old data hashes like its empty value.
 * Write tools compare it with the version an agent read to refuse stale edits.
 */
export const cardVersion = (card: Card): string =>
  hash53(
    JSON.stringify([
      card.id ?? null,
      card.number ?? null,
      card.name,
      card.description ?? "",
      card.type ?? null,
      card.priority ?? null,
      isoDate(card.dueDate),
      !!card.isDueDateCounterRelative,
      !!card.isDueDateCompleted,
      card.color || null,
      (card.tags ?? []).map((tag) => [tag.id ?? null, tag.text, tag.color ?? null]),
      (card.tasks ?? []).map((task) => [task.id ?? null, task.name, !!task.finished]),
      card.blockedBy ?? [],
      card.parent ?? null,
    ]),
  ).toString(36);
