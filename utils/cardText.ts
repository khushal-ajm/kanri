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

import type { Card, Tag } from "@/types/kanban-types";

/**
 * Whether a card's tag is the board's tag. Tags saved without an ID match by
 * name, as the card editor does.
 */
export const isBoardTag = (cardTag: Tag, boardTag: Tag) =>
  cardTag.id ? cardTag.id === boardTag.id : cardTag.text === boardTag.text;

// Reading HTML is slow, so a description is only read again once it changes
const descriptions = new WeakMap<Card, { html: string; text: string }>();

const endOfLine = /<\/(?:p|h[1-6]|li|blockquote|pre)>|<(?:br|hr)\b[^>]*>/gi;

/** The plain text of a card's description, with each paragraph on its own line. */
export const descriptionText = (card: Card): string => {
  const html = card.description ?? "";
  if (!html) return "";
  const known = descriptions.get(card);
  if (known?.html === html) return known.text;
  const text = new DOMParser().parseFromString(html.replace(endOfLine, "$&\n"), "text/html").body.textContent ?? "";
  descriptions.set(card, { html, text });
  return text;
};

/** The lines of a card that the board does not show: description, subtasks and attachment names. */
export const hiddenLines = (card: Card): string[] => [
  ...descriptionText(card).split("\n"),
  ...(card.tasks ?? []).map((task) => task.name),
  ...(card.attachments ?? []).map(({ name }) => name),
];

/** The text an agent's search matches against: name, description, subtask names and attachment names. */
export const searchableText = (card: Card) => [card.name, ...hiddenLines(card)].join("\n");