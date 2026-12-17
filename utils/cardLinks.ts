/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00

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

// The rules for links between cards: blocked by and parent card. The boards
// store enforces them, so the card editor and agents share them.

import type { Board, Card } from "@/types/kanban-types";
import { isDivider } from "./cardValues";

/** A change to a card's links: a field left out stays, null clears it. */
export interface CardLinks {
  blockedBy?: number[] | null;
  parent?: number | null;
}

/** Most cards one card can be blocked by. */
export const maxBlockedBy = 50;

/** A link that breaks a link rule. Its message says which, for the user or an agent. */
export class CardLinkError extends Error {}

type Linked = Pick<Card, "number" | "blockedBy" | "parent">;

/**
 * Why the change to a card's links breaks a link rule, or null when it is
 * fine. `card` is the card as it is now: a new card has no number yet.
 * Links the card already has may point at cards deleted since.
 */
export const linkProblem = (boards: Board[], card: Linked, links: CardLinks): string | null => {
  const cards = boards.flatMap(board => board.columns.flatMap(column => column.cards));
  const find = (number: number) => cards.find(c => c.number === number) ?? null;
  const target = (number: number, kept: boolean, what: string) => {
    if (number === card.number) return `A card can't be ${what} itself (#${number})`;
    const found = find(number);
    if (!found) return kept ? null : `No card #${number} to link to`;
    if (isDivider(found)) return `#${number} is a divider, not a card: it can't be linked to`;
    return null;
  };

  if (links.blockedBy) {
    const list = links.blockedBy;
    if (list.length > maxBlockedBy) return `A card can be blocked by at most ${maxBlockedBy} cards`;
    if (new Set(list).size !== list.length) return "The blocked-by list names a card more than once";
    for (const number of list) {
      const problem = target(number, !!card.blockedBy?.includes(number), "blocked by");
      if (problem) return problem;
    }
    // A loop: one of the new blockers is, through its own blockers, blocked by this card
    if (card.number !== undefined) {
      const seen = new Set<number>();
      const waiting = [...list];
      while (waiting.length > 0) {
        const number = waiting.pop()!;
        if (number === card.number) return `That would make a loop: #${card.number} would end up blocked by itself`;
        if (seen.has(number)) continue;
        seen.add(number);
        waiting.push(...(find(number)?.blockedBy ?? []));
      }
    }
  }

  if (links.parent !== undefined && links.parent !== null) {
    const problem = target(links.parent, links.parent === card.parent, "the parent of");
    if (problem) return problem;
    // Parents are one level deep
    if (find(links.parent)?.parent !== undefined) {
      return `#${links.parent} has a parent itself, so it can't be a parent: parents are one level deep`;
    }
    if (card.number !== undefined && cards.some(c => c.parent === card.number)) {
      return `#${card.number} has child cards, so it can't have a parent: parents are one level deep`;
    }
  }
  return null;
};

/**
 * Gives the cards of imported boards fresh numbers after `after`, in the order
 * the boards store numbers cards (oldest board first, then by column and
 * position), so an import never collides with existing cards. Links between
 * imported cards follow them. Links to other cards are kept only when
 * `keepOtherLinks` (a full import, which replaces every card: they read as
 * deleted); otherwise they could name an unrelated card here, so they are
 * dropped. Returns the last number handed out.
 */
export const numberImportedCards = (boards: Board[], after: number, { keepOtherLinks }: { keepOtherLinks: boolean }) => {
  const time = (b: Board) => (b.createdAt ? new Date(b.createdAt).getTime() : 0);
  const cards = [...boards]
    .sort((a, b) => time(a) - time(b))
    .flatMap(board => board.columns.flatMap(column => column.cards));

  const renumbered = new Map<number, number>();
  let last = after;
  for (const card of cards) {
    const old = card.number;
    delete card.number;
    if (isDivider(card)) continue;
    card.number = ++last;
    if (old !== undefined && !renumbered.has(old)) renumbered.set(old, card.number);
  }

  const follow = (number: number) => renumbered.get(number) ?? (keepOtherLinks ? number : undefined);
  for (const card of cards) {
    if (card.blockedBy) {
      const blockedBy = [...new Set(card.blockedBy.map(follow).filter(n => n !== undefined))];
      if (blockedBy.length > 0) card.blockedBy = blockedBy;
      else delete card.blockedBy;
    }
    if (card.parent !== undefined) {
      const parent = follow(card.parent);
      if (parent !== undefined) card.parent = parent;
      else delete card.parent;
    }
  }
  return last;
};
