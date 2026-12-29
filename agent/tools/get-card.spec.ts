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

const fullCard = (): Card => ({
  id: "c1",
  number: 142,
  name: "Fix login crash",
  description: "<p>Crashes on <strong>submit</strong>.</p><ul><li><p>Repro on macOS</p></li></ul>",
  type: "bug",
  priority: "urgent",
  dueDate: "2026-12-20T09:00:00.000Z",
  isDueDateCounterRelative: true,
  isDueDateCompleted: false,
  color: "#ff8800",
  tags: [{ id: "tag-ui", text: "UI", color: "#ff0000" }],
  tasks: [
    { id: "s1", name: "Reproduce", finished: true },
    { id: "s2", name: "Patch", finished: false },
  ],
});

const boardWith = (...cards: Card[]): Board => ({
  id: "app",
  title: "App",
  globalTags: [{ id: "tag-ui", text: "UI", color: "#ff0000" }],
  columns: [
    { id: "todo", title: "Todo", cards: [] },
    { id: "wip", title: "Work in progress", cards },
  ],
});

describe("kanri_get_card", () => {
  it("returns the full card by number, with its board, column and version", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([boardWith(fullCard())]);

    const result = await call.ok("kanri_get_card", { cardNumber: 142 });
    expect(result).toEqual({
      card: {
        number: 142,
        name: "Fix login crash",
        isDivider: false,
        cardType: "bug",
        priority: "urgent",
        dueDate: "2026-12-20T09:00:00.000Z",
        isDueDateCounterRelative: true,
        isDueDateCompleted: false,
        color: "#ff8800",
        description: "Crashes on **submit**.\n\n- Repro on macOS",
        tags: [{ id: "tag-ui", name: "UI", color: "#ff0000" }],
        subtasks: [
          { id: "s1", name: "Reproduce", finished: true },
          { id: "s2", name: "Patch", finished: false },
        ],
        comments: [],
        attachments: [],
        blockedBy: [],
        parent: null,
        children: [],
        journey: expect.objectContaining({ isFinished: false, feedback: [] }),
      },
      board: { id: "app", title: "App" },
      column: { id: "wip", title: "Work in progress" },
      version: expect.any(String),
    });
    expect(result.version).not.toBe("");
  });

  it("fills in every field of a card saved before those fields existed", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([boardWith({ id: "old", number: 3, name: "Old card" })]);

    expect((await call.ok("kanri_get_card", { cardNumber: 3 })).card).toEqual({
      number: 3,
      name: "Old card",
      isDivider: false,
      cardType: null,
      priority: null,
      dueDate: null,
      isDueDateCounterRelative: false,
      isDueDateCompleted: false,
      color: null,
      description: "",
      tags: [],
      subtasks: [],
      comments: [],
      attachments: [],
      blockedBy: [],
      parent: null,
      children: [],
      journey: expect.objectContaining({ isFinished: false, feedback: [] }),
    });
  });

  it("names an unknown card number and how to find cards", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([boardWith(fullCard())]);

    const error = await call.error("kanri_get_card", { cardNumber: 999 });
    expect(error).toContain("#999");
    expect(error).toContain("kanri_search_cards");
  });

  it("rejects a card number that is not a positive whole number", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([boardWith(fullCard())]);

    expect(await call.error("kanri_get_card", { cardNumber: 1.5 })).toContain("cardNumber");
    expect(await call.error("kanri_get_card", { cardNumber: "#142" })).toContain("cardNumber");
  });

  describe("version", () => {
    const versionOf = async (card: Card, column = "wip", index = 0) => {
      const { call, loadBoards } = agentTest();
      const board = boardWith();
      board.columns.find((c) => c.id === column)!.cards.splice(index, 0, card);
      if (index > 0) board.columns.find((c) => c.id === column)!.cards.unshift({ id: "x", number: 1, name: "Other" });
      loadBoards([board]);
      return (await call.ok("kanri_get_card", { cardNumber: card.number })).version;
    };

    it("stays the same when nothing changed, wherever the card sits", async () => {
      const original = await versionOf(fullCard());
      expect(await versionOf(fullCard())).toBe(original);
      expect(await versionOf(fullCard(), "todo")).toBe(original);
      expect(await versionOf(fullCard(), "wip", 1)).toBe(original);
    });

    it("changes when any field of the card changes", async () => {
      const original = await versionOf(fullCard());
      const changes: ((card: Card) => void)[] = [
        (c) => (c.name = "Renamed"),
        (c) => (c.description = "<p>Other</p>"),
        (c) => (c.type = "story"),
        (c) => (c.priority = "low"),
        (c) => (c.dueDate = "2026-12-21T09:00:00.000Z"),
        (c) => (c.isDueDateCounterRelative = false),
        (c) => (c.isDueDateCompleted = true),
        (c) => (c.color = "#000000"),
        (c) => (c.tags = []),
        (c) => (c.tasks![1]!.finished = true),
        (c) => (c.tasks![0]!.name = "Reproduce again"),
        (c) => c.tasks!.push({ id: "s3", name: "Ship", finished: false }),
      ];
      const versions = new Set([original]);
      for (const change of changes) {
        const card = fullCard();
        change(card);
        versions.add(await versionOf(card));
      }
      expect(versions.size).toBe(changes.length + 1);
    });

    it("treats a field missing on old data like its empty value", async () => {
      expect(await versionOf({ id: "o", number: 5, name: "Old" })).toBe(
        await versionOf({ id: "o", number: 5, name: "Old", tags: [], tasks: [], description: "", dueDate: null }),
      );
    });
  });
});
