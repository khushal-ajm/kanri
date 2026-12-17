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
  name: "Ship sync",
  tasks: [
    { id: "s1", name: "Design", finished: true },
    { id: "s2", name: "Build", finished: false },
  ],
});

const board = (...cards: Card[]): Board => ({
  id: "app",
  title: "App",
  globalTags: [],
  columns: [{ id: "todo", title: "Todo", cards }],
});

/** Loads boards from the fake file, as Kanri does on start, so changes autosave. */
const setup = async (...cards: Card[]) => {
  tauriFile.reset({ boards: [board(...cards)], lastCardNumber: 7 });
  const agent = agentTest();
  await agent.boards.init();
  return agent;
};

const savedSubtasks = () =>
  (tauriFile.disk.boards as Board[])[0]!.columns[0]!.cards[0]!.tasks!.map(({ name, finished }) => ({ name, finished }));

describe("kanri_add_subtask", () => {
  it("adds an unfinished subtask at the end and replies once it is saved", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_add_subtask", { cardNumber: 7, version, name: "  Test  " });

    expect(result).toEqual({
      cardNumber: 7,
      version: expect.any(String),
      subtask: { id: expect.any(String), name: "Test", finished: false },
      previous: {},
    });
    expect(result.version).not.toBe(version);
    expect(savedSubtasks()).toEqual([
      { name: "Design", finished: true },
      { name: "Build", finished: false },
      { name: "Test", finished: false },
    ]);
    const read = await call.ok("kanri_get_card", { cardNumber: 7 });
    expect(read.version).toBe(result.version);
    expect(read.card.subtasks.at(-1)).toEqual(result.subtask);
  });

  it("refuses a stale version and changes nothing", async () => {
    const { call, boards } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    boards.mutateCard("app", "todo", "c1", (c) => (c.name = "Renamed by the user"));

    expect(await call.error("kanri_add_subtask", { cardNumber: 7, version, name: "Test" })).toBe(
      "card changed since you read it; call kanri_get_card and retry",
    );
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card.subtasks).toHaveLength(2);
  });

  it("rejects an empty or over-long name, stating the limit", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    expect(await call.error("kanri_add_subtask", { cardNumber: 7, version, name: "   " })).toContain("empty");
    expect(await call.error("kanri_add_subtask", { cardNumber: 7, version, name: "x".repeat(501) })).toContain("500");
    expect(await call.ok("kanri_add_subtask", { cardNumber: 7, version, name: "x".repeat(500) })).toBeTruthy();
  });

  it("names an unknown card", async () => {
    const { call } = await setup(card());
    expect(await call.error("kanri_add_subtask", { cardNumber: 99, version: "x", name: "Test" })).toContain("#99");
  });
});

describe("kanri_update_subtask", () => {
  it("ticks a subtask and reports what it was", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s2", finished: true });

    expect(result).toEqual({
      cardNumber: 7,
      version: expect.any(String),
      subtask: { id: "s2", name: "Build", finished: true },
      previous: { finished: false },
    });
    expect(savedSubtasks()).toEqual([
      { name: "Design", finished: true },
      { name: "Build", finished: true },
    ]);
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).version).toBe(result.version);
  });

  it("renames and unticks a subtask in one call", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_update_subtask", {
      cardNumber: 7,
      version,
      subtaskId: "s1",
      name: " Redesign ",
      finished: false,
    });

    expect(result.subtask).toEqual({ id: "s1", name: "Redesign", finished: false });
    expect(result.previous).toEqual({ name: "Design", finished: true });
    expect(savedSubtasks()[0]).toEqual({ name: "Redesign", finished: false });
  });

  it("names an unknown subtask and changes nothing", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const error = await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "nope", finished: true });
    expect(error).toContain('"nope"');
    expect(error).toContain("#7");
    expect(error).toContain("kanri_get_card");
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).version).toBe(version);
  });

  it("refuses a stale version", async () => {
    const { call, boards } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    boards.mutateCard("app", "todo", "c1", (c) => (c.tasks![0]!.finished = false));

    expect(await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s2", finished: true })).toContain(
      "card changed since you read it",
    );
    expect(savedSubtasks()[1]).toEqual({ name: "Build", finished: false });
  });

  it("needs a change, and limits the name", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    expect(await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s1" })).toMatch(/name or finished/);
    expect(await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s1", name: "" })).toContain("empty");
    expect(
      await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s1", name: "x".repeat(501) }),
    ).toContain("500");
  });

  it("can't remove a subtask by any request shape", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    for (const extra of [{ delete: true }, { remove: true }, { subtasks: [] }]) {
      await call.error("kanri_update_subtask", { cardNumber: 7, version, subtaskId: "s1", ...extra });
    }
    expect(savedSubtasks()).toHaveLength(2);
  });
});

describe("subtasks saved without an ID", () => {
  it("get one when Kanri loads, so agents can address them", async () => {
    const { call } = await setup({ id: "c1", number: 7, name: "Old", tasks: [{ name: "Legacy", finished: false }] });
    const { version, card: read } = await call.ok("kanri_get_card", { cardNumber: 7 });
    const subtaskId = read.subtasks[0]!.id;
    expect(subtaskId).toEqual(expect.any(String));

    await call.ok("kanri_update_subtask", { cardNumber: 7, version, subtaskId, finished: true });
    expect(savedSubtasks()).toEqual([{ name: "Legacy", finished: true }]);
  });
});
