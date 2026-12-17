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

const ui = { id: "tag-ui", text: "UI", color: "#ff0000", style: "background-color: #ff0000; color: #f4f4f5" };
const bug = { id: "tag-bug", text: "Bug", color: "#00ff00" };

const card = (): Card => ({ id: "c1", number: 7, name: "Ship sync", tags: [{ ...bug }] });

const board = (...cards: Card[]): Board => ({
  id: "app",
  title: "App",
  globalTags: [ui, bug],
  columns: [{ id: "todo", title: "Todo", cards }],
});

const setup = async (...cards: Card[]) => {
  tauriFile.reset({ boards: [board(...cards)], lastCardNumber: 7 });
  const agent = agentTest();
  await agent.boards.init();
  return agent;
};

const savedBoard = () => (tauriFile.disk.boards as Board[])[0]!;
const savedTagIds = () => savedBoard().columns[0]!.cards[0]!.tags!.map((tag) => tag.id);

describe("kanri_tag_card", () => {
  it("applies one of the board's tags and replies once it is saved", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_tag_card", { cardNumber: 7, version, tagId: "tag-ui" });

    expect(result).toEqual({
      cardNumber: 7,
      version: expect.any(String),
      tags: [
        { id: "tag-bug", name: "Bug", color: "#00ff00" },
        { id: "tag-ui", name: "UI", color: "#ff0000" },
      ],
      previous: { tags: [{ id: "tag-bug", name: "Bug", color: "#00ff00" }] },
    });
    expect(savedTagIds()).toEqual(["tag-bug", "tag-ui"]);
    // Applied exactly as the card editor applies it, style included
    expect(savedBoard().columns[0]!.cards[0]!.tags![1]).toEqual(ui);
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).version).toBe(result.version);
  });

  it("changes nothing when the card already has the tag", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_tag_card", { cardNumber: 7, version, tagId: "tag-bug" });
    expect(result.version).toBe(version);
    expect(result.previous).toEqual({});
    expect(savedTagIds()).toEqual(["tag-bug"]);
  });

  it("names an unknown tag, and never creates one", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const error = await call.error("kanri_tag_card", { cardNumber: 7, version, tagId: "tag-new" });
    expect(error).toContain('"tag-new"');
    expect(error).toContain("kanri_get_board");
    expect(await call.error("kanri_tag_card", { cardNumber: 7, version, tagId: "x", name: "New" })).toContain("name");
    expect(savedBoard().globalTags).toEqual([ui, bug]);
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).version).toBe(version);
  });

  it("only applies tags from the card's own board", async () => {
    tauriFile.reset({
      boards: [board(card()), { id: "other", title: "Other", globalTags: [{ id: "tag-x", text: "X" }], columns: [] }],
      lastCardNumber: 7,
    });
    const { call, boards } = agentTest();
    await boards.init();
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    expect(await call.error("kanri_tag_card", { cardNumber: 7, version, tagId: "tag-x" })).toContain('board "App"');
  });

  it("refuses a stale version", async () => {
    const { call, boards } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    boards.mutateCard("app", "todo", "c1", (c) => (c.name = "Renamed"));

    expect(await call.error("kanri_tag_card", { cardNumber: 7, version, tagId: "tag-ui" })).toBe(
      "card changed since you read it; call kanri_get_card and retry",
    );
    expect(savedTagIds()).toEqual(["tag-bug"]);
  });
});

describe("kanri_untag_card", () => {
  it("removes the tag from the card and leaves it on the board", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_untag_card", { cardNumber: 7, version, tagId: "tag-bug" });

    expect(result).toEqual({
      cardNumber: 7,
      version: expect.any(String),
      tags: [],
      previous: { tags: [{ id: "tag-bug", name: "Bug", color: "#00ff00" }] },
    });
    expect(savedTagIds()).toEqual([]);
    expect(savedBoard().globalTags).toEqual([ui, bug]);
  });

  it("changes nothing when the card doesn't have the tag", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    const result = await call.ok("kanri_untag_card", { cardNumber: 7, version, tagId: "tag-ui" });
    expect(result).toMatchObject({ version, previous: {}, tags: [{ id: "tag-bug" }] });
  });

  it("names an unknown tag", async () => {
    const { call } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    expect(await call.error("kanri_untag_card", { cardNumber: 7, version, tagId: "gone" })).toContain('"gone"');
  });

  it("refuses a stale version", async () => {
    const { call, boards } = await setup(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    boards.mutateCard("app", "todo", "c1", (c) => (c.tasks = [{ id: "s", name: "New", finished: false }]));

    expect(await call.error("kanri_untag_card", { cardNumber: 7, version, tagId: "tag-bug" })).toContain(
      "card changed since you read it",
    );
    expect(savedTagIds()).toEqual(["tag-bug"]);
  });
});
