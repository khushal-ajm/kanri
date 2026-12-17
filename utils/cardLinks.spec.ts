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

import { describe, expect, it } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { linkProblem, linkProblemMessage, numberImportedCards } from "./cardLinks";

const card = (number: number, extra: Partial<Card> = {}): Card => ({ id: `c${number}`, number, name: `Card ${number}`, ...extra });

/** An exported file's boards: Old is older than New, though listed second. */
const exported = (): Board[] => [
  { id: "new", title: "New", createdAt: "2026-05-01T00:00:00Z", columns: [
    { id: "n1", title: "Todo", cards: [card(10, { blockedBy: [3, 7], parent: 2 })] },
  ] },
  { id: "old", title: "Old", createdAt: "2025-01-01T00:00:00Z", columns: [
    { id: "o1", title: "Todo", cards: [card(2), { id: "d", name: "---" }, card(3, { blockedBy: [2] })] },
  ] },
];
const numbers = (boards: Board[]) => boards.map((b) => b.columns.map((c) => c.cards.map((card) => card.number)));

describe("numbering imported cards", () => {
  it("numbers cards after the counter, oldest board first, and follows links to them", () => {
    const boards = exported();
    expect(numberImportedCards(boards, 20, { keepOtherLinks: true })).toBe(23);
    expect(numbers(boards)).toEqual([[[23]], [[21, undefined, 22]]]);
    expect(boards[0]!.columns[0]!.cards[0]).toMatchObject({ blockedBy: [22, 7], parent: 21 });
    expect(boards[1]!.columns[0]!.cards[2]!.blockedBy).toEqual([21]);
  });

  it("numbers cards after every kept link, so a kept link never names a new card", () => {
    // An old export without lastCardNumber: card 7 is outside the file, and the counter is behind it
    const boards = exported();
    expect(numberImportedCards(boards, 0, { keepOtherLinks: true })).toBe(10);
    expect(numbers(boards)).toEqual([[[10]], [[8, undefined, 9]]]);
    expect(boards[0]!.columns[0]!.cards[0]).toMatchObject({ blockedBy: [9, 7], parent: 8 });
  });

  it("drops links to cards outside the import when they can't be kept", () => {
    const boards = exported();
    numberImportedCards(boards, 20, { keepOtherLinks: false });
    expect(boards[0]!.columns[0]!.cards[0]!.blockedBy).toEqual([22]);
    const lonely: Board[] = [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [card(5, { blockedBy: [9], parent: 9 })] }] }];
    numberImportedCards(lonely, 0, { keepOtherLinks: false });
    expect(lonely[0]!.columns[0]!.cards[0]).toEqual({ id: "c5", number: 1, name: "Card 5" });
  });
});

describe("link problems", () => {
  const boards = (): Board[] => [{ id: "b", title: "B", columns: [
    { id: "c", title: "C", cards: [card(1), card(2, { parent: 1 }), { id: "d", number: 3, name: "---" }] },
  ] }];

  it.each([
    ["itself", { number: 1 }, { blockedBy: [1] }, { code: "blockedBySelf", number: 1 }],
    ["itself as parent", { number: 1 }, { parent: 1 }, { code: "parentSelf", number: 1 }],
    ["a missing card", { number: 1 }, { blockedBy: [99] }, { code: "missing", number: 99 }],
    ["a divider", { number: 1 }, { parent: 3 }, { code: "divider", number: 3 }],
    ["repeats", { number: 1 }, { blockedBy: [2, 2] }, { code: "repeated" }],
    ["too many", { number: 1 }, { blockedBy: Array.from({ length: 51 }, (_, i) => i + 10) }, { code: "tooMany", limit: 50 }],
    ["a nested parent", { number: 4 }, { parent: 2 }, { code: "parentHasParent", number: 2 }],
  ])("names %s by a code and its card", (_, linked, links, expected) => {
    expect(linkProblem(boards(), linked, links)).toEqual(expected);
  });

  it("names a loop and a card with children", () => {
    const b = boards();
    b[0]!.columns[0]!.cards[0]!.blockedBy = [2];
    expect(linkProblem(b, { number: 2 }, { blockedBy: [1] })).toEqual({ code: "loop", number: 2 });
    b[0]!.columns[0]!.cards.push(card(5));
    expect(linkProblem(b, { number: 1 }, { parent: 5 })).toEqual({ code: "hasChildren", number: 1 });
  });

  it("explains a problem in English for agents", () => {
    expect(linkProblemMessage({ code: "missing", number: 99 })).toBe("No card #99 to link to");
    expect(linkProblemMessage({ code: "tooMany", limit: 50 })).toBe("A card can be blocked by at most 50 cards");
  });
});
