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

import { describe, expect, it, vi } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { tauriFile } from "../fake-tauri-store";
import { agentTest } from "../testing";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));

const card = (number: number, extra: Partial<Card> = {}): Card => ({ id: `c${number}`, number, name: `Card ${number}`, ...extra });

/** A spec (#1) on App with two tickets, one on another board, and a loose card (#5). */
const boards = (): Board[] => [
  { id: "app", title: "App", columns: [
    { id: "todo", title: "Todo", cards: [card(1), card(2, { parent: 1 }), card(5)] },
    { id: "done", title: "Done", cards: [card(3, { parent: 1, blockedBy: [2, 99] })] },
  ] },
  { id: "ops", title: "Ops", columns: [{ id: "inbox", title: "Inbox", cards: [card(4, { parent: 1, blockedBy: [3] })] }] },
];

/** A handler over boards loaded from the fake file, so writes really save. */
const setup = async () => {
  tauriFile.reset({ boards: boards(), pins: [], lastCardNumber: 5 });
  const agent = agentTest();
  await agent.boards.init();
  const read = async (cardNumber: number) => await agent.call.ok("kanri_get_card", { cardNumber });
  const saved = (number: number) =>
    (tauriFile.disk.boards as Board[]).flatMap((b) => b.columns.flatMap((c) => c.cards)).find((c) => c.number === number)!;
  return { ...agent, read, saved };
};

const linked = (number: number, boardId: string, boardTitle: string, columnTitle: string) =>
  ({ number, name: `Card ${number}`, boardId, boardTitle, columnTitle });

describe("card links for agents", () => {
  it("kanri_get_card shows where each linked card is, and a deleted one as deleted", async () => {
    const { read } = await setup();

    expect((await read(3)).card).toMatchObject({
      blockedBy: [linked(2, "app", "App", "Todo"), { number: 99, deleted: true }],
      parent: linked(1, "app", "App", "Todo"),
      children: [],
    });
    expect((await read(1)).card).toMatchObject({
      blockedBy: [],
      parent: null,
      children: [linked(2, "app", "App", "Todo"), linked(3, "app", "App", "Done"), linked(4, "ops", "Ops", "Inbox")],
    });
  });

  it("card summaries carry blocked-by and parent numbers only", async () => {
    const { call } = await setup();

    const board = await call.ok("kanri_get_board", { boardId: "app" });
    const summaries = board.columns.flatMap((c) => c.cards);
    expect(summaries.map(({ number, blockedBy, parent }) => ({ number, blockedBy, parent }))).toEqual([
      { number: 1, blockedBy: [], parent: null },
      { number: 2, blockedBy: [], parent: 1 },
      { number: 5, blockedBy: [], parent: null },
      { number: 3, blockedBy: [2, 99], parent: 1 },
    ]);
    const found = await call.ok("kanri_search_cards", { boardId: "ops" });
    expect(found.cards[0]).toMatchObject({ number: 4, blockedBy: [3], parent: 1 });
  });

  it("kanri_create_card creates a card with links and shows them", async () => {
    const { call, saved } = await setup();

    const created = await call.ok("kanri_create_card", { boardId: "ops", columnId: "inbox", name: "Ticket", blockedBy: [2, 4], parent: 1 });
    expect(created.card).toMatchObject({
      blockedBy: [linked(2, "app", "App", "Todo"), linked(4, "ops", "Ops", "Inbox")],
      parent: linked(1, "app", "App", "Todo"),
    });
    expect(saved(6)).toMatchObject({ blockedBy: [2, 4], parent: 1 });
  });

  it("kanri_create_card refuses links that break a rule, creating nothing", async () => {
    const { call, boards } = await setup();

    expect(await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "T", blockedBy: [77] })).toContain("#77");
    expect(await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "T", parent: 2 })).toContain("#2 has a parent");
    expect(await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "T", blockedBy: [2, 2] })).toContain("blockedBy");
    expect(boards.lastCardNumber).toBe(5);
  });

  it("kanri_update_card replaces blocked-by, sets the parent, and returns the previous numbers", async () => {
    const { call, read, saved } = await setup();

    const { version } = await read(5);
    const result = await call.ok("kanri_update_card", { cardNumber: 5, version, blockedBy: [3, 4], parent: 1 });
    expect(result.previous).toEqual({ blockedBy: [], parent: null });
    expect(result.version).not.toBe(version);
    expect(saved(5)).toMatchObject({ blockedBy: [3, 4], parent: 1 });

    const again = await call.ok("kanri_update_card", { cardNumber: 5, version: result.version, blockedBy: [2] });
    expect(again.previous).toEqual({ blockedBy: [3, 4] });
    expect(saved(5)).toMatchObject({ blockedBy: [2], parent: 1 });
  });

  it("kanri_update_card clears links with null", async () => {
    const { call, read, saved } = await setup();

    const { version } = await read(3);
    const result = await call.ok("kanri_update_card", { cardNumber: 3, version, blockedBy: null, parent: null });
    expect(result.previous).toEqual({ blockedBy: [2, 99], parent: 1 });
    expect(saved(3).blockedBy).toBeUndefined();
    expect(saved(3).parent).toBeUndefined();
  });

  it("kanri_update_card refuses a loop or a second level of parents, changing nothing", async () => {
    const { call, read, saved } = await setup();

    // #4 is blocked by #3, so #3 can't be blocked by #4
    const { version } = await read(3);
    expect(await call.error("kanri_update_card", { cardNumber: 3, version, blockedBy: [4], name: "Renamed" })).toContain("loop");
    expect(await call.error("kanri_update_card", { cardNumber: 3, version, parent: 2 })).toContain("#2 has a parent");
    const spec = await read(1);
    expect(await call.error("kanri_update_card", { cardNumber: 1, version: spec.version, parent: 5 })).toContain("#1 has child cards");
    expect(saved(3)).toMatchObject({ name: "Card 3", blockedBy: [2, 99], parent: 1 });
    expect((await read(3)).version).toBe(version);
  });
});
