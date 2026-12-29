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

const launchBoard = (): Board => ({
  id: "launch",
  title: "Product Launch",
  globalTags: [
    { id: "tag-ui", text: "UI", color: "#ff0000" },
    { id: "tag-docs", text: "Docs" },
  ],
  columns: [
    {
      id: "todo",
      title: "Todo",
      cards: [
        {
          id: "c1",
          number: 7,
          name: "Write copy",
          description: "<p>Long text that must not appear</p>",
          type: "story",
          priority: "high",
          dueDate: "2026-12-20T09:00:00.000Z",
          tags: [{ id: "tag-docs", text: "Docs" }],
          tasks: [
            { id: "s1", name: "Draft", finished: true },
            { id: "s2", name: "Review", finished: false },
          ],
        },
        { id: "d1", name: "---" },
        { id: "c2", number: 8, name: "Old card" },
      ],
    },
    { id: "done", title: "Done", cards: [] },
  ],
});

describe("kanri_get_board", () => {
  it("returns columns, the board's tags and a summary of every card, without descriptions", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([launchBoard()]);

    expect(await call.ok("kanri_get_board", { boardId: "launch" })).toEqual({
      board: { id: "launch", title: "Product Launch" },
      tags: [
        { id: "tag-ui", name: "UI", color: "#ff0000" },
        { id: "tag-docs", name: "Docs", color: null },
      ],
      cardCount: 2,
      columns: [
        {
          id: "todo",
          title: "Todo",
          cards: [
            {
              number: 7,
              name: "Write copy",
              isDivider: false,
              cardType: "story",
              priority: "high",
              dueDate: "2026-12-20T09:00:00.000Z",
              isDueDateCompleted: false,
              tags: ["Docs"],
              subtasks: { finished: 1, total: 2 },
              blockedBy: [],
              parent: null,
              attachmentCount: 0,
            },
            {
              number: null,
              name: "---",
              isDivider: true,
              cardType: null,
              priority: null,
              dueDate: null,
              isDueDateCompleted: false,
              tags: [],
              subtasks: { finished: 0, total: 0 },
              blockedBy: [],
              parent: null,
              attachmentCount: 0,
            },
            {
              number: 8,
              name: "Old card",
              isDivider: false,
              cardType: null,
              priority: null,
              dueDate: null,
              isDueDateCompleted: false,
              tags: [],
              subtasks: { finished: 0, total: 0 },
              blockedBy: [],
              parent: null,
              attachmentCount: 0,
            },
          ],
        },
        { id: "done", title: "Done", cards: [] },
      ],
    });
  });

  it("names a card's tag by the board's current tag name", async () => {
    const { call, loadBoards } = agentTest();
    const board = launchBoard();
    board.globalTags![1]!.text = "Documentation";
    loadBoards([board]);

    const result = await call.ok("kanri_get_board", { boardId: "launch" });
    expect(result.columns[0]?.cards[0]?.tags).toEqual(["Documentation"]);
  });

  it("refuses a board of more than 300 cards and points to kanri_search_cards", async () => {
    const { call, loadBoards } = agentTest();
    const cards = (count: number): Card[] =>
      Array.from({ length: count }, (_, i) => ({ id: `c${i}`, number: i + 1, name: `Card ${i}` }));
    loadBoards([
      { id: "big", title: "Big", columns: [{ id: "a", title: "A", cards: [...cards(301)] }] },
      // 300 cards plus dividers is still allowed: dividers are not cards
      { id: "ok", title: "Ok", columns: [{ id: "b", title: "B", cards: [...cards(300), { id: "d", name: "---" }] }] },
    ]);

    const error = await call.error("kanri_get_board", { boardId: "big" });
    expect(error).toContain("301 cards");
    expect(error).toContain("kanri_search_cards");
    await call.ok("kanri_get_board", { boardId: "ok" });
  });

  it("names an unknown board and how to find board IDs", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([launchBoard()]);

    const error = await call.error("kanri_get_board", { boardId: "nope" });
    expect(error).toContain('"nope"');
    expect(error).toContain("kanri_list_boards");
  });

  it("tolerates a board saved before tags existed", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([{ id: "old", title: "Old", globalTags: null, columns: [{ id: "x", title: "X", cards: [{ name: "Bare", tags: null } as Card] }] }]);

    const result = await call.ok("kanri_get_board", { boardId: "old" });
    expect(result.tags).toEqual([]);
    expect(result.columns[0]?.cards[0]).toMatchObject({ name: "Bare", tags: [], number: null });
  });
});
