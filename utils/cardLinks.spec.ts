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

import { describe, expect, it } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { numberImportedCards } from "./cardLinks";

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

  it("drops links to cards outside the import when they can't be kept", () => {
    const boards = exported();
    numberImportedCards(boards, 20, { keepOtherLinks: false });
    expect(boards[0]!.columns[0]!.cards[0]!.blockedBy).toEqual([22]);
    const lonely: Board[] = [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [card(5, { blockedBy: [9], parent: 9 })] }] }];
    numberImportedCards(lonely, 0, { keepOtherLinks: false });
    expect(lonely[0]!.columns[0]!.cards[0]).toEqual({ id: "c5", number: 1, name: "Card 5" });
  });
});
