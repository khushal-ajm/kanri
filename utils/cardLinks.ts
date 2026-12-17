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

/** Which link rule a change breaks, and the card or limit involved. */
export type LinkProblem =
  | { code: "blockedBySelf" | "parentSelf" | "missing" | "divider" | "loop" | "parentHasParent" | "hasChildren"; number: number }
  | { code: "repeated" }
  | { code: "tooMany"; limit: number };

/** Each link problem in English, for agents. The card editor translates the code instead. */
const englishProblems: { [C in LinkProblem["code"]]: (p: Extract<LinkProblem, { code: C }>) => string } = {
  blockedBySelf: ({ number }) => `A card can't be blocked by itself (#${number})`,
  parentSelf: ({ number }) => `A card can't be the parent of itself (#${number})`,
  missing: ({ number }) => `No card #${number} to link to`,
  divider: ({ number }) => `#${number} is a divider, not a card: it can't be linked to`,
  loop: ({ number }) => `That would make a loop: #${number} would end up blocked by itself`,
  parentHasParent: ({ number }) => `#${number} has a parent itself, so it can't be a parent: parents are one level deep`,
  hasChildren: ({ number }) => `#${number} has child cards, so it can't have a parent: parents are one level deep`,
  repeated: () => "The blocked-by list names a card more than once",
  tooMany: ({ limit }) => `A card can be blocked by at most ${limit} cards`,
};

/** A link problem as an English sentence. */
export const linkProblemMessage = (problem: LinkProblem): string =>
  (englishProblems[problem.code] as (p: LinkProblem) => string)(problem);

/** A link that breaks a link rule. Its message is in English, for agents; `problem` says which rule. */
export class CardLinkError extends Error {
  constructor(readonly problem: LinkProblem) {
    super(linkProblemMessage(problem));
  }
}

type Linked = Pick<Card, "number" | "blockedBy" | "parent">;

/**
 * Which link rule the change to a card's links breaks, or null when it is
 * fine. `card` is the card as it is now: a new card has no number yet.
 * Links the card already has may point at cards deleted since.
 */
export const linkProblem = (boards: Board[], card: Linked, links: CardLinks): LinkProblem | null => {
  const cards = boards.flatMap(board => board.columns.flatMap(column => column.cards));
  const find = (number: number) => cards.find(c => c.number === number) ?? null;
  const target = (number: number, kept: boolean, self: "blockedBySelf" | "parentSelf"): LinkProblem | null => {
    if (number === card.number) return { code: self, number };
    const found = find(number);
    if (!found) return kept ? null : { code: "missing", number };
    if (isDivider(found)) return { code: "divider", number };
    return null;
  };

  if (links.blockedBy) {
    const list = links.blockedBy;
    if (list.length > maxBlockedBy) return { code: "tooMany", limit: maxBlockedBy };
    if (new Set(list).size !== list.length) return { code: "repeated" };
    for (const number of list) {
      const problem = target(number, !!card.blockedBy?.includes(number), "blockedBySelf");
      if (problem) return problem;
    }
    // A loop: one of the new blockers is, through its own blockers, blocked by this card
    if (card.number !== undefined) {
      const seen = new Set<number>();
      const waiting = [...list];
      while (waiting.length > 0) {
        const number = waiting.pop()!;
        if (number === card.number) return { code: "loop", number: card.number };
        if (seen.has(number)) continue;
        seen.add(number);
        waiting.push(...(find(number)?.blockedBy ?? []));
      }
    }
  }

  if (links.parent !== undefined && links.parent !== null) {
    const problem = target(links.parent, links.parent === card.parent, "parentSelf");
    if (problem) return problem;
    // Parents are one level deep
    if (find(links.parent)?.parent !== undefined) return { code: "parentHasParent", number: links.parent };
    if (card.number !== undefined && cards.some(c => c.parent === card.number)) {
      return { code: "hasChildren", number: card.number };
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
 * dropped. Numbering starts after any kept link too. Returns the last number
 * handed out.
 */
export const numberImportedCards = (boards: Board[], after: number, { keepOtherLinks }: { keepOtherLinks: boolean }) => {
  const time = (b: Board) => (b.createdAt ? new Date(b.createdAt).getTime() : 0);
  const cards = [...boards]
    .sort((a, b) => time(a) - time(b))
    .flatMap(board => board.columns.flatMap(column => column.cards));

  // A kept link to a card outside the import keeps its number, so new numbers start after it too:
  // an old export may have no counter to say how high its numbers went
  const own = new Set(cards.filter(card => !isDivider(card)).map(card => card.number));
  let last = after;
  if (keepOtherLinks) {
    for (const card of cards) {
      for (const number of [...(card.blockedBy ?? []), card.parent]) {
        if (number !== undefined && !own.has(number)) last = Math.max(last, number);
      }
    }
  }

  const renumbered = new Map<number, number>();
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
