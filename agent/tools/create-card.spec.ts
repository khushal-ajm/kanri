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

import { describe, expect, it, vi } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { listTools } from "../catalogue";
import { agentTest } from "../testing";
import { tauriFile } from "../fake-tauri-store";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));

type SavedCard = Card & { id: string };
const savedCards = (columnId: string): SavedCard[] => {
  for (const board of (tauriFile.disk.boards ?? []) as Board[]) {
    const column = board.columns.find((c) => c.id === columnId);
    if (column) return column.cards as SavedCard[];
  }
  return [];
};

const appBoard = (): Board => ({
  id: "app",
  title: "App",
  createdAt: "2026-01-01T00:00:00.000Z",
  columns: [
    { id: "todo", title: "Todo", cards: [{ id: "c1", number: 7, name: "Existing" }] },
    { id: "done", title: "Done", cards: [] },
  ],
});
const otherBoard = (): Board => ({ id: "home", title: "Home", columns: [{ id: "chores", title: "Chores", cards: [] }] });

/** A handler over boards loaded from the fake disk, so changes are saved. */
const writeTest = async () => {
  tauriFile.reset({ boards: [appBoard(), otherBoard()], lastCardNumber: 7 });
  const test = agentTest();
  await test.boards.init();
  return test;
};

describe("kanri_create_card", () => {
  it("adds a card at the end of the column and returns its number and version", async () => {
    const { call } = await writeTest();

    const result = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "  Write docs " });

    expect(result).toEqual({
      cardNumber: 8,
      version: expect.any(String),
      card: {
        number: 8,
        name: "Write docs",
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
      },
      board: { id: "app", title: "App" },
      column: { id: "todo", title: "Todo" },
    });
    expect(savedCards("todo").map((c) => [c.number, c.name])).toEqual([
      [7, "Existing"],
      [8, "Write docs"],
    ]);
    expect(tauriFile.disk.lastCardNumber).toBe(8);
  });

  it("sets the optional fields it is given", async () => {
    const { call } = await writeTest();

    const { card, cardNumber, version } = await call.ok("kanri_create_card", {
      boardId: "app",
      columnId: "done",
      name: "Fix crash",
      cardType: "bug",
      priority: "urgent",
      dueDate: "2026-12-20T09:00:00Z",
      color: "#2563eb",
      description: "Crashes on **submit**.\n\n- Repro on macOS",
    });

    expect(card).toMatchObject({
      cardType: "bug",
      priority: "urgent",
      dueDate: "2026-12-20T09:00:00.000Z",
      color: "#2563eb",
      description: "Crashes on **submit**.\n\n- Repro on macOS",
    });
    // What the agent reads back afterwards is the same card, at the same version
    const read = await call.ok("kanri_get_card", { cardNumber });
    expect(read.card).toEqual(card);
    expect(read.version).toBe(version);
    expect(savedCards("done")[0]).toMatchObject({ type: "bug", priority: "urgent", color: "#2563eb" });
    expect(savedCards("done")[0]!.description).toContain("<strong>submit</strong>");
  });

  it("takes a due date alone as the start of that day in the user's time zone", async () => {
    const { call } = await writeTest();

    const { card } = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "Ship", dueDate: "2026-12-20" });

    expect(card.dueDate).toBe(new Date(2026, 11, 20).toISOString());
  });

  it("numbers cards in the order they are created, across boards", async () => {
    const { call } = await writeTest();

    const first = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "One" });
    const second = await call.ok("kanri_create_card", { boardId: "home", columnId: "chores", name: "Two" });

    expect([first.cardNumber, second.cardNumber]).toEqual([8, 9]);
    expect(savedCards("chores").map((c) => c.number)).toEqual([9]);
  });

  it("creates the same card twice when asked twice", async () => {
    const { call } = await writeTest();

    await call.ok("kanri_create_card", { boardId: "app", columnId: "done", name: "Again" });
    await call.ok("kanri_create_card", { boardId: "app", columnId: "done", name: "Again" });

    expect(savedCards("done").map((c) => c.name)).toEqual(["Again", "Again"]);
  });

  it("accepts a name of exactly 500 characters and a description of exactly 50,000", async () => {
    const { call } = await writeTest();

    const { card } = await call.ok("kanri_create_card", {
      boardId: "app",
      columnId: "todo",
      name: "x".repeat(500),
      description: "y".repeat(50_000),
    });

    expect(card.name).toHaveLength(500);
    expect(card.description).toHaveLength(50_000);
  });

  it.each([
    ["an unknown board", { boardId: "nope" }, 'No board with ID "nope"'],
    ["a column on another board", { columnId: "chores" }, 'No column with ID "chores" on board "App"'],
    ["an empty name", { name: "" }, "Card name must not be empty"],
    ["a blank name", { name: "   " }, "Card name must not be empty"],
    ["a name over 500 characters", { name: "x".repeat(501) }, "Card name must be at most 500 characters"],
    ["the divider name", { name: "---" }, "A card can't be named ---"],
    ["the divider name with spaces", { name: " --- " }, "A card can't be named ---"],
    ["a description over 50,000 characters", { description: "y".repeat(50_001) }, "at most 50,000 characters"],
    ["an unknown card type", { cardType: "epic" }, '"story"'],
    ["an unknown priority", { priority: "critical" }, '"urgent"'],
    ["a date that is not ISO 8601", { dueDate: "20/12/2026" }, "ISO 8601"],
    ["an impossible date", { dueDate: "2026-02-30" }, "ISO 8601"],
    ["a colour that is not a hex code", { color: "red" }, "#rrggbb"],
    ["a field cards do not have", { tags: ["UI"] }, "tags"],
    ["a missing name", { name: undefined }, "name"],
  ])("rejects %s, saying what is allowed", async (_, change, message) => {
    const { call } = await writeTest();

    const error = await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "Card", ...change });

    expect(error).toContain(message);
    expect(savedCards("todo")).toHaveLength(1);
    expect(tauriFile.saves).toBe(0);
  });

  it("replies only once the card is saved to disk", async () => {
    const { call } = await writeTest();
    tauriFile.holdSaves = true;

    let replied = false;
    const reply = call("kanri_create_card", { boardId: "app", columnId: "done", name: "Later" }).then((result) => {
      replied = true;
      return result;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(replied).toBe(false);
    expect(savedCards("done")).toHaveLength(0);

    tauriFile.releaseSaves();
    expect((await reply).isError).toBeFalsy();
    expect(savedCards("done").map((c) => c.name)).toEqual(["Later"]);
  });

  it("reports an error when the card cannot be saved", async () => {
    const { call } = await writeTest();
    tauriFile.failSaves = true;

    expect(await call.error("kanri_create_card", { boardId: "app", columnId: "done", name: "Lost" })).toContain("disk full");
  });
});

describe("create tools", () => {
  it.each(["kanri_create_board", "kanri_create_card"])("%s is a write, neither idempotent nor destructive", (name) => {
    const tool = listTools().find((t) => t.name === name)!;
    expect(tool.annotations).toEqual({ readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false });
  });
});
