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
import { agentTest } from "../testing";
import type { ToolOutput } from ".";

const boards = (): Board[] => [
  {
    id: "app",
    title: "App",
    globalTags: [
      { id: "tag-ui", text: "UI" },
      { id: "tag-api", text: "API" },
    ],
    columns: [
      {
        id: "todo",
        title: "Todo",
        cards: [
          { id: "a", number: 1, name: "Fix login crash", type: "bug", priority: "urgent", tags: [{ id: "tag-ui", text: "UI" }] },
          { id: "d", name: "---" },
          {
            id: "b",
            number: 2,
            name: "Add export",
            type: "story",
            priority: "low",
            description: "<p>Needs a <strong>CSV</strong> option</p>",
            dueDate: "2026-12-10T12:00:00.000Z",
            tags: [{ id: "tag-api", text: "API" }],
          },
        ],
      },
      {
        id: "done",
        title: "Done",
        cards: [{ id: "c", number: 3, name: "Write docs", tasks: [{ name: "Login section", finished: false }], dueDate: "2026-12-20T12:00:00.000Z" }],
      },
    ],
  },
  {
    id: "home",
    title: "Home",
    globalTags: [{ id: "tag-ui2", text: "ui" }],
    columns: [{ id: "list", title: "List", cards: [{ id: "e", number: 4, name: "Buy LOGIN stickers", tags: [{ id: "tag-ui2", text: "ui" }] }] }],
  },
];

const numbers = (result: ToolOutput<"kanri_search_cards">) => result.cards.map((card) => card.number);

const search = async (args: Record<string, unknown>) => {
  const { call, loadBoards } = agentTest();
  loadBoards(boards());
  return await call.ok("kanri_search_cards", args);
};

describe("kanri_search_cards", () => {
  it("returns every card in board, column and position order, with its board and column, and no dividers", async () => {
    const result = await search({});
    expect(numbers(result)).toEqual([1, 2, 3, 4]);
    expect(result.total).toBe(4);
    expect(result.nextCursor).toBeNull();
    expect(result.cards[1]).toEqual({
      number: 2,
      name: "Add export",
      isDivider: false,
      cardType: "story",
      priority: "low",
      dueDate: "2026-12-10T12:00:00.000Z",
      isDueDateCompleted: false,
      tags: ["API"],
      subtasks: { finished: 0, total: 0 },
      blockedBy: [],
      parent: null,
      attachmentCount: 0,
      board: { id: "app", title: "App" },
      column: { id: "todo", title: "Todo" },
    });
  });

  it("matches text in names, descriptions and subtasks, ignoring case", async () => {
    expect(numbers(await search({ text: "login" }))).toEqual([1, 3, 4]);
    expect(numbers(await search({ text: "csv" }))).toEqual([2]);
  });

  it("filters by board, column, card type and priority", async () => {
    expect(numbers(await search({ boardId: "home" }))).toEqual([4]);
    expect(numbers(await search({ columnId: "done" }))).toEqual([3]);
    expect(numbers(await search({ boardId: "app", columnId: "todo" }))).toEqual([1, 2]);
    expect(numbers(await search({ cardType: "bug" }))).toEqual([1]);
    expect(numbers(await search({ priority: "low" }))).toEqual([2]);
    expect(numbers(await search({ text: "login", boardId: "app" }))).toEqual([1, 3]);
  });

  it("filters by tag ID, or by tag name on every board", async () => {
    expect(numbers(await search({ tag: "tag-ui" }))).toEqual([1]);
    expect(numbers(await search({ tag: "UI" }))).toEqual([1, 4]);
    expect(numbers(await search({ tag: "ui", boardId: "app" }))).toEqual([1]);
  });

  it("finds a card whose tag was saved without an ID by the board tag's name, as kanri_tag_card matches it", async () => {
    const { call, loadBoards } = agentTest();
    const [app] = boards();
    app!.columns[0]!.cards[0]!.tags = [{ text: "API" }];
    loadBoards([app!]);

    expect(numbers(await call.ok("kanri_search_cards", { tag: "tag-api" }))).toEqual([1, 2]);
  });

  it("filters by a due-date range, inclusive, leaving out cards with no due date", async () => {
    expect(numbers(await search({ dueFrom: "2026-12-10T12:00:00Z" }))).toEqual([2, 3]);
    expect(numbers(await search({ dueTo: "2026-12-15T00:00:00Z" }))).toEqual([2]);
    expect(numbers(await search({ dueFrom: "2026-12-11T00:00:00Z", dueTo: "2026-12-20T12:00:00Z" }))).toEqual([3]);
  });

  it("reads a date without a time as the whole of that day in the user's time zone", async () => {
    const { call, loadBoards } = agentTest();
    const noon = new Date(2026, 11, 20, 12).toISOString();
    loadBoards([{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{ id: "x", number: 9, name: "Due", dueDate: noon }] }] }]);

    expect(numbers(await call.ok("kanri_search_cards", { dueFrom: "2026-12-20", dueTo: "2026-12-20" }))).toEqual([9]);
    expect(numbers(await call.ok("kanri_search_cards", { dueTo: "2026-12-19" }))).toEqual([]);
    expect(numbers(await call.ok("kanri_search_cards", { dueFrom: "2026-12-21" }))).toEqual([]);
  });

  it("rejects a due date that is not ISO 8601", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards(boards());
    expect(await call.error("kanri_search_cards", { dueFrom: "next week" })).toContain("dueFrom");
  });

  it("names an unknown board, column or tag", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards(boards());
    expect(await call.error("kanri_search_cards", { boardId: "nope" })).toContain("kanri_list_boards");
    expect(await call.error("kanri_search_cards", { columnId: "nope" })).toContain('"nope"');
    expect(await call.error("kanri_search_cards", { boardId: "home", columnId: "todo" })).toContain('"Home"');
    expect(await call.error("kanri_search_cards", { tag: "Urgent" })).toContain('"Urgent"');
  });

  it("returns at most 50 cards a page, with a cursor for the next page", async () => {
    const { call, loadBoards } = agentTest();
    const cards: Card[] = Array.from({ length: 120 }, (_, i) => ({ id: `c${i}`, number: i + 1, name: `Card ${i + 1}` }));
    cards.splice(10, 0, { id: "div", name: "---" });
    loadBoards([{ id: "big", title: "Big", columns: [{ id: "col", title: "Col", cards }] }]);

    const first = await call.ok("kanri_search_cards", {});
    expect(first.cards).toHaveLength(50);
    expect(first.total).toBe(120);
    expect(first.nextCursor).toEqual(expect.any(String));

    const second = await call.ok("kanri_search_cards", { cursor: first.nextCursor });
    const third = await call.ok("kanri_search_cards", { cursor: second.nextCursor });
    expect(third.nextCursor).toBeNull();
    expect([...numbers(first), ...numbers(second), ...numbers(third)]).toEqual(cards.filter((c) => c.number).map((c) => c.number));
  });

  it("takes a smaller page size, but never more than 50", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards(boards());
    const page = await call.ok("kanri_search_cards", { limit: 3 });
    expect(numbers(page)).toEqual([1, 2, 3]);
    expect(numbers(await call.ok("kanri_search_cards", { limit: 3, cursor: page.nextCursor }))).toEqual([4]);
    expect(await call.error("kanri_search_cards", { limit: 51 })).toContain("limit");
  });

  it("rejects a cursor it did not make", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards(boards());
    expect(await call.error("kanri_search_cards", { cursor: "garbage" })).toContain("cursor");
  });
});
