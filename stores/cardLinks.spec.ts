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

import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import type { Card } from "@/types/kanban-types";
import { CardLinkError } from "@/utils/cardLinks";
import { useBoardsStore } from "./boards";

const card = (number: number, extra: Partial<Card> = {}): Card => ({ id: `c${number}`, number, name: `Card ${number}`, ...extra });

/** Two boards: cards 1 to 4 on App, 5 on Ops, and a divider. */
const setup = () => {
  const store = useBoardsStore();
  store.boards = [
    { id: "app", title: "App", columns: [
      { id: "todo", title: "Todo", cards: [card(1), card(2), { id: "div", name: "---" }, card(3)] },
      { id: "done", title: "Done", cards: [card(4)] },
    ] },
    { id: "ops", title: "Ops", columns: [{ id: "inbox", title: "Inbox", cards: [card(5)] }] },
  ];
  store.lastCardNumber = 5;
  const link = (number: number, links: { blockedBy?: number[] | null; parent?: number | null }) => {
    const { board, column, card } = store.cardByNumber(number)!;
    store.setCardLinks(board.id, column.id, card.id!, links);
  };
  const get = (number: number) => store.cardByNumber(number)!.card;
  return { store, link, get };
};

describe("card links", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("sets the cards a card is blocked by, across boards, and bumps lastEdited", () => {
    const { store, link, get } = setup();
    link(1, { blockedBy: [2, 5] });
    expect(get(1).blockedBy).toEqual([2, 5]);
    expect(store.boardById("app")!.lastEdited).toBeInstanceOf(Date);
  });

  it.each([
    ["itself", { blockedBy: [1] }, "#1"],
    ["a missing card", { blockedBy: [2, 99] }, "#99"],
    ["a divider", { blockedBy: [6] }, "divider"],
    ["itself as parent", { parent: 1 }, "#1"],
    ["a missing parent", { parent: 99 }, "#99"],
    ["a divider as parent", { parent: 6 }, "divider"],
  ])("refuses a link to %s, changing nothing", (_, links, message) => {
    const { store, link, get } = setup();
    // A card renamed to the divider name keeps its number
    store.createCard("app", "todo", { id: "c6", name: "Was a card" });
    store.mutateCard("app", "todo", "c6", (c) => (c.name = "---"));
    expect(() => link(1, links)).toThrow(CardLinkError);
    expect(() => link(1, links)).toThrow(message);
    expect(get(1).blockedBy).toBeUndefined();
    expect(get(1).parent).toBeUndefined();
  });

  it("refuses a blocked-by list with repeats or more than 50 cards", () => {
    const { link } = setup();
    expect(() => link(1, { blockedBy: [2, 2] })).toThrow(CardLinkError);
    expect(() => link(1, { blockedBy: Array.from({ length: 51 }, (_, i) => i + 2) })).toThrow("50");
  });

  it("refuses a blocked-by loop, however long", () => {
    const { link, get } = setup();
    link(1, { blockedBy: [2] });
    link(2, { blockedBy: [5] });
    expect(() => link(5, { blockedBy: [1] })).toThrow(/loop/);
    expect(() => link(2, { blockedBy: [5, 1] })).toThrow(/loop/);
    expect(get(5).blockedBy).toBeUndefined();
    // Two cards blocked by the same card is not a loop
    link(3, { blockedBy: [2, 5] });
    expect(get(3).blockedBy).toEqual([2, 5]);
  });

  it("keeps parents one level deep", () => {
    const { link, get } = setup();
    link(2, { parent: 1 });
    link(3, { parent: 1 });
    // A parent can't have a parent
    expect(() => link(4, { parent: 2 })).toThrow(/#2 has a parent/);
    // A card with children can't be given a parent
    expect(() => link(1, { parent: 5 })).toThrow(/#1 has child cards/);
    expect(get(1).parent).toBeUndefined();
    expect(get(4).parent).toBeUndefined();
  });

  it("clears links with null, and leaves a field left out alone", () => {
    const { link, get } = setup();
    link(1, { blockedBy: [2], parent: 5 });
    link(1, { blockedBy: null });
    expect(get(1).blockedBy).toBeUndefined();
    expect(get(1).parent).toBe(5);
    link(1, { parent: null });
    expect(get(1).parent).toBeUndefined();
  });

  it("leaves links to a deleted card in place, and lets them be kept", () => {
    const { store, link, get } = setup();
    link(1, { blockedBy: [2], parent: 5 });
    store.deleteCard("app", "todo", "c2");
    store.deleteCard("ops", "inbox", "c5");
    expect(get(1)).toMatchObject({ blockedBy: [2], parent: 5 });
    // Adding a link keeps the deleted one, but a deleted card can't be newly linked
    link(1, { blockedBy: [2, 3], parent: 5 });
    expect(get(1)).toMatchObject({ blockedBy: [2, 3], parent: 5 });
    expect(() => link(4, { blockedBy: [2] })).toThrow("#2");
  });

  it("lists a card's children, on any board, in board and column order", () => {
    const { store, link } = setup();
    link(5, { parent: 1 });
    link(4, { parent: 1 });
    link(2, { parent: 1 });
    expect(store.childrenOf(1).map(({ card }) => card.number)).toEqual([2, 4, 5]);
    expect(store.childrenOf(2)).toEqual([]);
  });

  it("checks the links a new card is created with", () => {
    const { store } = setup();
    store.createCard("app", "todo", { id: "n", name: "New", blockedBy: [2], parent: 1 });
    expect(store.cardByNumber(6)!.card).toMatchObject({ blockedBy: [2], parent: 1 });
    expect(() => store.createCard("app", "todo", { id: "m", name: "Bad", blockedBy: [99] })).toThrow(CardLinkError);
    expect(() => store.createCard("app", "todo", { id: "m", name: "Bad", parent: 6 })).toThrow(/#6 has a parent/);
    // Nothing is added, and no number is used up
    expect(store.boardById("app")!.columns[0]!.cards.map((c) => c.id)).toEqual(["c1", "c2", "div", "c3", "n"]);
    expect(store.lastCardNumber).toBe(6);
  });
});
