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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { agentTest } from "../testing";

// The Tauri store plugin: an in-memory file whose `disk` holds what the last save wrote
const tauriFile = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  disk: {} as Record<string, unknown>,
  reset(disk: Record<string, unknown>) {
    this.disk = JSON.parse(JSON.stringify(disk));
    this.data = JSON.parse(JSON.stringify(disk));
  },
}));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      return tauriFile.data[key];
    }
    async set(key: string, value: unknown) {
      tauriFile.data[key] = JSON.parse(JSON.stringify(value));
    }
    async save() {
      tauriFile.disk = JSON.parse(JSON.stringify(tauriFile.data));
    }
  },
}));

const card = (): Card => ({
  id: "c1",
  number: 7,
  name: "Fix login crash",
  type: "bug",
  priority: "high",
  dueDate: "2026-12-20T09:00:00.000Z",
  isDueDateCounterRelative: false,
  isDueDateCompleted: false,
  color: "#ff8800",
});

const board = (): Board => ({
  id: "app",
  title: "App",
  globalTags: [],
  columns: [
    { id: "todo", title: "Todo", cards: [card()] },
    { id: "wip", title: "Work in progress", cards: [{ id: "c2", number: 8, name: "Other" }] },
  ],
});

/** A handler over boards loaded from the fake file, so writes really save. */
const setup = async () => {
  tauriFile.reset({ boards: [board()], pins: [], lastCardNumber: 8 });
  const agent = agentTest();
  await agent.boards.init();
  const read = async (cardNumber = 7) => (await agent.call.ok("kanri_get_card", { cardNumber })).version;
  const savedCard = (columnIndex = 0, index = 0) =>
    (tauriFile.disk.boards as Board[])[0]!.columns[columnIndex]!.cards[index]!;
  return { ...agent, read, savedCard };
};

beforeEach(() => tauriFile.reset({}));

describe("kanri_update_card", () => {
  it("renames a card, saves it, and reports the new version and the previous name", async () => {
    const { call, read, savedCard } = await setup();
    const version = await read();

    const result = await call.ok("kanri_update_card", { cardNumber: 7, version, name: "  Fix logout crash " });

    expect(result).toEqual({ cardNumber: 7, version: await read(), previous: { name: "Fix login crash" } });
    expect(result.version).not.toBe(version);
    expect(savedCard().name).toBe("Fix logout crash");
  });

  it("changes several fields in one call and reports each previous value", async () => {
    const { call, read, savedCard } = await setup();

    const result = await call.ok("kanri_update_card", {
      cardNumber: 7,
      version: await read(),
      cardType: "story",
      priority: "low",
      dueDate: "2026-12-24T17:00:00Z",
      isDueDateCompleted: true,
      color: "#00aa00",
    });

    expect(result.previous).toEqual({
      cardType: "bug",
      priority: "high",
      dueDate: "2026-12-20T09:00:00.000Z",
      isDueDateCompleted: false,
      color: "#ff8800",
    });
    expect(savedCard()).toMatchObject({
      name: "Fix login crash",
      type: "story",
      priority: "low",
      dueDate: "2026-12-24T17:00:00.000Z",
      isDueDateCompleted: true,
      color: "#00aa00",
    });
  });

  it("clears card type, priority, due date and colour with null", async () => {
    const { call, read } = await setup();

    const result = await call.ok("kanri_update_card", {
      cardNumber: 7,
      version: await read(),
      cardType: null,
      priority: null,
      dueDate: null,
      color: null,
    });

    expect(result.previous).toEqual({ cardType: "bug", priority: "high", dueDate: "2026-12-20T09:00:00.000Z", color: "#ff8800" });
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card).toMatchObject({
      cardType: null,
      priority: null,
      dueDate: null,
      color: null,
    });
  });

  it("takes a due date without a time as that day in the user's time zone", async () => {
    const { call, read, savedCard } = await setup();
    await call.ok("kanri_update_card", { cardNumber: 7, version: await read(), dueDate: "2027-01-05" });

    const due = new Date(savedCard().dueDate!);
    expect([due.getFullYear(), due.getMonth() + 1, due.getDate(), due.getHours()]).toEqual([2027, 1, 5, 0]);
  });

  it("stores a due date as the same type create_card and the card editor do", async () => {
    const { call, read, boards } = await setup();
    await call.ok("kanri_update_card", { cardNumber: 7, version: await read(), dueDate: "2027-01-05T09:00:00Z" });
    const { card: created } = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", dueDate: "2027-01-05" });

    expect(boards.cardByNumber(7)!.card.dueDate).toBeInstanceOf(Date);
    expect(boards.cardByNumber(created.number!)!.card.dueDate).toBeInstanceOf(Date);
  });

  it("writes nothing when the card changed since the agent read it", async () => {
    const { call, read, savedCard, boards } = await setup();
    const version = await read();
    boards.mutateCard("app", "todo", "c1", (c) => (c.name = "Renamed by me"));
    await boards.whenSaved();

    const error = await call.error("kanri_update_card", { cardNumber: 7, version, name: "Agent name", priority: "low" });

    expect(error).toBe("card changed since you read it; call kanri_get_card and retry");
    expect(savedCard()).toMatchObject({ name: "Renamed by me", priority: "high" });
  });

  it("rejects an empty name, the divider name and names over 500 characters", async () => {
    const { call, read, savedCard } = await setup();
    const version = await read();

    expect(await call.error("kanri_update_card", { cardNumber: 7, version, name: "   " })).toContain("1 to 500");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, name: "---" })).toContain("divider");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, name: "x".repeat(501) })).toContain("500");
    expect(savedCard().name).toBe("Fix login crash");
  });

  it("rejects values that aren't allowed, and fields it can't change", async () => {
    const { call, read } = await setup();
    const version = await read();

    expect(await call.error("kanri_update_card", { cardNumber: 7, version, cardType: "epic" })).toContain("cardType");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, priority: "asap" })).toContain("priority");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, dueDate: "next week" })).toContain("ISO 8601");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, color: "red" })).toContain("#rrggbb");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, name: null })).toContain("name");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version, description: "x" })).toContain("description");
  });

  it("names an unknown card number", async () => {
    const { call } = await setup();
    expect(await call.error("kanri_update_card", { cardNumber: 99, version: "x", name: "New" })).toContain("#99");
  });
});

describe("kanri_move_card", () => {
  it("moves a card to the end of another column, keeping its version, and reports where it was", async () => {
    const { call, read, savedCard } = await setup();
    const version = await read();

    const result = await call.ok("kanri_move_card", { cardNumber: 7, version, columnId: "wip" });

    expect(result).toEqual({
      cardNumber: 7,
      version,
      previous: { column: { id: "todo", title: "Todo" }, position: 0 },
    });
    expect(savedCard(1, 1).name).toBe("Fix login crash");
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).column).toEqual({ id: "wip", title: "Work in progress" });
  });

  it("moves a card to a position in the column", async () => {
    const { call, read, savedCard } = await setup();
    await call.ok("kanri_move_card", { cardNumber: 7, version: await read(), columnId: "wip", position: 0 });
    expect([savedCard(1, 0).name, savedCard(1, 1).name]).toEqual(["Fix login crash", "Other"]);
  });

  it("moves a card within its own column", async () => {
    const { call, read, savedCard } = await setup();
    await call.ok("kanri_move_card", { cardNumber: 8, version: await read(8), columnId: "todo", position: 0 });
    await call.ok("kanri_move_card", { cardNumber: 8, version: await read(8), columnId: "todo", position: 1 });
    expect([savedCard(0, 0).name, savedCard(0, 1).name]).toEqual(["Fix login crash", "Other"]);
  });

  it("refuses to move a card to another board", async () => {
    const { call, read, boards, savedCard } = await setup();
    boards.createBoard("Elsewhere", [{ id: "far", title: "Far", cards: [] }]);
    await boards.whenSaved();

    const error = await call.error("kanri_move_card", { cardNumber: 7, version: await read(), columnId: "far" });
    expect(error).toContain("own board");
    expect(savedCard().name).toBe("Fix login crash");
  });

  it("names an unknown column", async () => {
    const { call, read } = await setup();
    const error = await call.error("kanri_move_card", { cardNumber: 7, version: await read(), columnId: "nope" });
    expect(error).toContain('"nope"');
    expect(error).toContain("kanri_get_board");
  });

  it("writes nothing when the card changed since the agent read it", async () => {
    const { call, read, boards, savedCard } = await setup();
    const version = await read();
    boards.mutateCard("app", "todo", "c1", (c) => (c.priority = "low"));

    const error = await call.error("kanri_move_card", { cardNumber: 7, version, columnId: "wip" });
    expect(error).toBe("card changed since you read it; call kanri_get_card and retry");
    await boards.whenSaved();
    expect(savedCard().name).toBe("Fix login crash");
  });
});
