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

const card = (extra: Partial<Card> = {}): Card => ({ id: "c1", number: 7, name: "Ship sync", ...extra });

const board = (...cards: Card[]): Board => ({
  id: "app",
  title: "App",
  lastEdited: "2026-12-01T09:00:00.000Z",
  globalTags: [],
  columns: [{ id: "todo", title: "Todo", cards }],
});

/** Loads boards from the fake file, as Kanri does on start, so changes autosave. */
const setup = async (cards: Card[] = [card()], agent?: string) => {
  tauriFile.reset({ boards: [board(...cards)], lastCardNumber: 7 });
  const test = agentTest({ agent });
  await test.boards.init();
  return test;
};

const saved = () => (tauriFile.disk.boards as Board[])[0]!;

describe("kanri_add_comment", () => {
  it("adds a Markdown comment by the agent, named by its client, and replies once it is saved", async () => {
    const { call } = await setup(undefined, "claude-code");

    const result = await call.ok("kanri_add_comment", { cardNumber: 7, text: "Tests pass: **42**" });

    expect(result).toEqual({
      cardNumber: 7,
      comment: {
        id: expect.any(String),
        author: "agent",
        agentName: "claude-code",
        text: "Tests pass: **42**",
        createdAt: expect.any(String),
        editedAt: null,
      },
    });
    expect(saved().columns[0]!.cards[0]!.comments).toEqual([
      { id: result.comment.id, author: "agent", agentName: "claude-code", text: "Tests pass: **42**", createdAt: result.comment.createdAt },
    ]);
    expect(saved().lastEdited).not.toBe("2026-12-01T09:00:00.000Z");
  });

  it("needs no version and leaves the card's version unchanged", async () => {
    const { call } = await setup();
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });

    await call.ok("kanri_add_comment", { cardNumber: 7, text: "Progress note" });

    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).version).toBe(version);
    // So an update from that read still goes through
    expect(await call.ok("kanri_update_card", { cardNumber: 7, version, name: "Renamed" })).toBeTruthy();
  });

  it("adds one comment per call, even with the same text", async () => {
    const { call } = await setup();
    await call.ok("kanri_add_comment", { cardNumber: 7, text: "Same" });
    await call.ok("kanri_add_comment", { cardNumber: 7, text: "Same" });
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card.comments).toHaveLength(2);
  });

  it("names an agent without a client name just as an agent", async () => {
    const { call } = await setup();
    const { comment } = await call.ok("kanri_add_comment", { cardNumber: 7, text: "Hi" });
    expect(comment).toMatchObject({ author: "agent", agentName: null });
  });

  it("rejects empty or over-long text, stating the limit", async () => {
    const { call } = await setup();
    expect(await call.error("kanri_add_comment", { cardNumber: 7, text: "  \n " })).toContain("empty");
    expect(await call.error("kanri_add_comment", { cardNumber: 7, text: "x".repeat(10_001) })).toContain("10,000");
    expect(await call.ok("kanri_add_comment", { cardNumber: 7, text: "x".repeat(10_000) })).toBeTruthy();
  });

  it("names an unknown card", async () => {
    const { call } = await setup();
    expect(await call.error("kanri_add_comment", { cardNumber: 99, text: "Hi" })).toContain("#99");
  });

  it("can't edit or delete a comment by any request shape", async () => {
    const { call } = await setup([card({ comments: [{ id: "m1", author: "user", text: "Mine", createdAt: "2026-12-01T09:00:00.000Z" }] })]);

    for (const extra of [{ commentId: "m1" }, { delete: true }, { comments: [] }, { id: "m1" }]) {
      await call.error("kanri_add_comment", { cardNumber: 7, text: "Overwrite", ...extra });
    }
    expect(saved().columns[0]!.cards[0]!.comments).toEqual([
      { id: "m1", author: "user", text: "Mine", createdAt: "2026-12-01T09:00:00.000Z" },
    ]);
  });
});

describe("kanri_get_card comments", () => {
  it("returns the card's comments oldest first, with author and time", async () => {
    const { call } = await setup(
      [
        card({
          comments: [
            { id: "m2", author: "user", text: "Answer", createdAt: "2026-12-03T09:00:00.000Z", editedAt: "2026-12-04T09:00:00.000Z" },
            { id: "m1", author: "agent", agentName: "cursor-vscode", text: "Question?", createdAt: "2026-12-02T09:00:00.000Z" },
          ],
        }),
      ],
      "claude-code",
    );
    await call.ok("kanri_add_comment", { cardNumber: 7, text: "Follow-up" });

    const { card: read } = await call.ok("kanri_get_card", { cardNumber: 7 });

    expect(read.comments).toEqual([
      { id: "m1", author: "agent", agentName: "cursor-vscode", text: "Question?", createdAt: "2026-12-02T09:00:00.000Z", editedAt: null },
      { id: "m2", author: "user", agentName: null, text: "Answer", createdAt: "2026-12-03T09:00:00.000Z", editedAt: "2026-12-04T09:00:00.000Z" },
      { id: expect.any(String), author: "agent", agentName: "claude-code", text: "Follow-up", createdAt: expect.any(String), editedAt: null },
    ]);
  });

  it("returns no comments for a card that never had any", async () => {
    const { call } = await setup();
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card.comments).toEqual([]);
  });
});
