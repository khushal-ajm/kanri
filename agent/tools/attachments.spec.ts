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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "@/types/kanban-types";
import { markAttachmentsTidied } from "@/utils/attachmentFiles";
import { disk } from "@/utils/fake-tauri-fs";
import { inTurn } from "../attachments";
import { tauriFile } from "../fake-tauri-store";
import { agentTest } from "../testing";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));
// Lets a test act as the user while files are being taken over
const during = vi.hoisted(() => ({ rename: undefined as (() => void) | undefined, exists: undefined as Promise<void> | undefined }));
vi.mock("@tauri-apps/plugin-fs", async () => {
  const fake = await import("@/utils/fake-tauri-fs");
  return {
    ...fake,
    exists: async (path: string) => {
      await during.exists;
      return fake.exists(path);
    },
    rename: async (from: string, to: string) => {
      await fake.rename(from, to);
      during.rename?.();
    },
  };
});
vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

const root = "/data/attachments";
/** A stand-in SHA-256: the same name gives the same one. */
const sha = (name: string) => Array.from(name, (c) => c.charCodeAt(0).toString(16)).join("").padEnd(64, "0").slice(0, 64);
const staged = (digit: string, name = "shot.png") => ({ stagingId: digit.repeat(32), fileName: name, name, size: 6, sha256: sha(name) });
const stage = (...files: ReturnType<typeof staged>[]) =>
  disk.reset(Object.fromEntries(files.map((f) => [`${root}/incoming/${f.stagingId}/${f.fileName}`, "pixels"])));

const setup = async (extra: Partial<Card> = {}) => {
  tauriFile.reset({ boards: [{ id: "app", title: "App", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 7, name: "Ship", ...extra }] }] }], lastCardNumber: 7 });
  const test = agentTest({ agent: "claude-code" });
  await test.boards.init();
  return test;
};
const saved = () => (tauriFile.disk.boards as { columns: { cards: Card[] }[] }[])[0]!.columns[0]!.cards;

beforeEach(() => {
  disk.reset();
  during.rename = undefined;
  during.exists = undefined;
  markAttachmentsTidied();
});

describe("kanri_add_attachment", () => {
  it("adds files and links by the agent, once saved, without changing the version", async () => {
    stage(staged("1"));
    const { call } = await setup();
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    const result = await call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [staged("1"), { url: "https://example.com", name: "Site" }] });

    expect(result.attachments).toMatchObject([
      { created: true, name: "shot.png", addedBy: "agent", agentName: "claude-code", path: `${root}/files/${"1".repeat(32)}/shot.png` },
      { created: true, name: "Site", kind: "link", url: "https://example.com" },
    ]);
    expect(saved()[0]!.attachments).toHaveLength(2);
    const read = await call.ok("kanri_get_card", { cardNumber: 7 });
    expect(read.version).toBe(version);
    expect(read.card.attachments).toHaveLength(2);
  });

  it("returns the existing attachment when the same file or link is sent again", async () => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    const link = { url: "https://example.com" };
    const first = await call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [staged("1"), link] });
    const again = await call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [staged("2"), link] });
    expect(again.attachments.map(({ id, created }) => ({ id, created }))).toEqual(first.attachments.map(({ id }) => ({ id, created: false })));
    expect(saved()[0]!.attachments).toHaveLength(2);
  });

  it("adds to the card asked for after it moved to a duplicate of its board", async () => {
    const { call, boards } = await setup();
    boards.duplicateBoard("app");
    const duplicate = boards.boards[1]!;
    boards.moveCard("app", duplicate.id, "todo", "todo", "c1");
    await call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [{ url: "https://example.com" }] });
    expect(duplicate.columns[0]!.cards.map(({ number, attachments }) => [number, attachments?.length ?? 0])).toEqual([[8, 0], [7, 1]]);
  });

  it("saves nothing when one staged file is gone", async () => {
    stage(staged("1"));
    const { call } = await setup();
    const error = await call.error("kanri_add_attachment", { cardNumber: 7, attachments: [staged("1"), staged("2")] });
    expect(error).toContain("Nothing was saved");
    expect(saved()[0]!.attachments ?? []).toEqual([]);
    expect(disk.paths()).toEqual([]);
  });

  it("never takes a path from the socket", async () => {
    const { call } = await setup();
    expect(await call.error("kanri_add_attachment", { cardNumber: 7, attachments: [{ path: "/etc/passwd" }] })).toContain("Invalid input");
    expect(await call.error("kanri_add_attachment", { cardNumber: 7, attachments: [{ url: "file:///etc/passwd" }] })).toContain("Invalid input");
  });
});

describe("kanri_add_comment with attachments", () => {
  it("saves the comment and its files together, once", async () => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    const input = (digit: string) => ({ cardNumber: 7, text: "Done", attachments: [staged(digit)] });
    const first = await call.ok("kanri_add_comment", input("1"));
    expect(first).toMatchObject({ created: true, attachments: [{ commentId: first.comment.id }] });

    const again = await call.ok("kanri_add_comment", input("2"));
    expect(again).toMatchObject({ created: false, comment: { id: first.comment.id } });
    expect(saved()[0]!.comments).toHaveLength(1);
    expect(saved()[0]!.attachments).toHaveLength(1);
  });
});

it("creates a card with attachments", async () => {
  stage(staged("1"));
  const { call } = await setup();
  const result = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", attachments: [staged("1")] });
  expect(result.card.attachments).toMatchObject([{ name: "shot.png" }]);
  expect(saved()[1]!.attachments).toHaveLength(1);
});

it("tells agents about missing files, counts attachments and finds them by name", async () => {
  const attachment = { id: "a1", kind: "file" as const, name: "Budget.xlsx", fileId: "9".repeat(24), fileName: "b.xlsx", size: 1, addedBy: "user" as const, createdAt: "2026-12-01T09:00:00.000Z" };
  const { call } = await setup({ attachments: [attachment] });
  expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card.attachments).toMatchObject([{ id: "a1", missing: true, agentName: null, commentId: null }]);
  expect((await call.ok("kanri_search_cards", { text: "budget" })).cards).toMatchObject([{ number: 7, attachmentCount: 1 }]);
});

describe("calls that overlap or repeat themselves", () => {
  it("adds once when the same retry arrives twice at once", async () => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    const link = { url: "https://example.com" };
    const send = (digit: string) => call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [staged(digit), link] });
    const [first, second] = await Promise.all([send("1"), send("2")]);
    expect(saved()[0]!.attachments).toHaveLength(2);
    expect([first, second].map((r) => r.attachments.map((a) => a.created))).toEqual([[true, true], [false, false]]);
  });

  it("posts one comment when the same retry arrives twice at once", async () => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    const send = (digit: string) => call.ok("kanri_add_comment", { cardNumber: 7, text: "Done", attachments: [staged(digit)] });
    const [first, second] = await Promise.all([send("1"), send("2")]);
    expect(second.comment.id).toBe(first.comment.id);
    expect(saved()[0]!.comments).toHaveLength(1);
    expect(saved()[0]!.attachments).toHaveLength(1);
  });

  it("adds identical items of one call once", async () => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    const result = await call.ok("kanri_add_attachment", { cardNumber: 7, attachments: [staged("1"), staged("2")] });
    expect(result.attachments.map((a) => a.created)).toEqual([true, false]);
    expect(result.attachments[1]!.id).toBe(result.attachments[0]!.id);
    expect(saved()[0]!.attachments).toHaveLength(1);
    expect(disk.paths()).toEqual([`${root}/files/${"1".repeat(32)}/shot.png`]);
  });

  it("still knows a retried comment that named an item twice", async () => {
    stage(staged("1"));
    const { call } = await setup();
    const link = { url: "https://example.com" };
    const input = { cardNumber: 7, text: "Done", attachments: [link, link] };
    await call.ok("kanri_add_comment", input);
    expect((await call.ok("kanri_add_comment", input)).created).toBe(false);
    expect(saved()[0]!.comments).toHaveLength(1);
    expect(saved()[0]!.attachments).toHaveLength(1);
    const card = await call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", attachments: [link, link] });
    expect(card.card.attachments).toHaveLength(1);
  });
});

describe("changes made by the user while files are taken over", () => {
  it.each([
    ["kanri_add_attachment", {}],
    ["kanri_add_comment", { text: "Done" }],
  ])("%s discards the files of a deleted card and says it is gone", async (tool, extra) => {
    stage(staged("1"));
    const { call, boards } = await setup();
    during.rename = () => boards.deleteCard("app", "todo", "c1");
    const error = await call.error(tool, { cardNumber: 7, ...extra, attachments: [staged("1")] });
    expect(error).toContain("No card #7");
    expect(disk.paths()).toEqual([]);
  });

  it("discards the files when the store can't add them", async () => {
    stage(staged("1"));
    const { call, boards } = await setup();
    vi.spyOn(boards, "addAttachments").mockReturnValue([]);
    expect(await call.error("kanri_add_attachment", { cardNumber: 7, attachments: [staged("1")] })).toContain("No card #7");
    expect(disk.paths()).toEqual([]);
  });

  it("discards the files of a new card whose column was deleted", async () => {
    stage(staged("1"));
    const { call, boards } = await setup();
    during.rename = () => boards.boards[0]!.columns.splice(0, 1);
    const error = await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", attachments: [staged("1")] });
    expect(error).toContain("No column");
    expect(disk.paths()).toEqual([]);
  });

  it("discards the files when a link rule refuses the new card", async () => {
    stage(staged("1"));
    const { call } = await setup();
    await call.error("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", blockedBy: [99], attachments: [staged("1")] });
    expect(disk.paths()).toEqual([]);
  });

  it("still replies when a comment is removed before it is saved", async () => {
    stage(staged("1"));
    const { call, boards } = await setup();
    tauriFile.holdSaves = true;
    const reply = call.ok("kanri_add_comment", { cardNumber: 7, text: "Done", attachments: [staged("1")] });
    await vi.waitFor(() => expect(boards.cardByNumber(7)!.card.comments).toHaveLength(1));
    boards.deleteComment("app", "todo", "c1", boards.cardByNumber(7)!.card.comments![0]!.id);
    tauriFile.releaseSaves();
    expect(await reply).toMatchObject({ created: true, comment: { text: "Done" }, attachments: [{ name: "shot.png" }] });
  });
});

it("takes only staged file names that are already clean", async () => {
  const { call } = await setup();
  for (const fileName of ["a/b.png", "..", "shot .png", "CON.txt"]) {
    const attachments = [{ ...staged("1"), fileName }];
    expect(await call.error("kanri_add_attachment", { cardNumber: 7, attachments }), fileName).toContain("Invalid input");
  }
});

describe("replies while the user edits", () => {
  const file = { id: "a1", kind: "file" as const, name: "b.txt", fileId: "9".repeat(24), fileName: "b.txt", size: 1, addedBy: "user" as const, createdAt: "2026-12-01T09:00:00.000Z" };
  const edit = (boards: Awaited<ReturnType<typeof setup>>["boards"], number: number) => {
    const { board, column, card } = boards.cardByNumber(number)!;
    boards.mutateCard(board.id, column.id, card.id!, (c) => {
      c.description = "<p>The user's words</p>";
    });
  };
  const stale = "card changed since you read it";

  it("pairs the card it read with that card's version", async () => {
    const { call, boards } = await setup({ attachments: [file] });
    let release = () => {};
    during.exists = new Promise<void>((resolve) => (release = resolve));
    const reading = call.ok("kanri_get_card", { cardNumber: 7 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    edit(boards, 7);
    release();
    const read = await reading;
    expect(read.card.description).toBe("");
    expect(await call.error("kanri_update_card", { cardNumber: 7, version: read.version, name: "Mine" })).toContain(stale);
  });

  it("does the same for a change that is still being saved", async () => {
    const { call, boards } = await setup();
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    tauriFile.holdSaves = true;
    const writing = call.ok("kanri_update_card", { cardNumber: 7, version, name: "Mine" });
    await vi.waitFor(() => expect(boards.cardByNumber(7)!.card.name).toBe("Mine"));
    edit(boards, 7);
    tauriFile.releaseSaves();
    const written = await writing;
    expect(await call.error("kanri_update_card", { cardNumber: 7, version: written.version, name: "Again" })).toContain(stale);
  });

  it("does the same for a new card, even one deleted before it is saved", async () => {
    stage(staged("1"));
    const { call, boards } = await setup();
    tauriFile.holdSaves = true;
    const creating = call.ok("kanri_create_card", { boardId: "app", columnId: "todo", name: "New", attachments: [staged("1")] });
    await vi.waitFor(() => expect(boards.cardByNumber(8)).not.toBeNull());
    boards.deleteCard("app", "todo", boards.cardByNumber(8)!.card.id!);
    tauriFile.releaseSaves();
    expect(await creating).toMatchObject({ cardNumber: 8, card: { name: "New", attachments: [{ name: "shot.png" }] } });
  });
});

describe("one call at a time", () => {
  afterEach(() => vi.useRealTimers());

  it("moves on from a call that never settles", async () => {
    vi.useFakeTimers();
    let ran = false;
    void inTurn(() => new Promise<never>(() => {}));
    const next = inTurn(async () => (ran = true));
    await vi.advanceTimersByTimeAsync(14_999);
    expect(ran).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await next).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("moves on at once from a call that fails", async () => {
    vi.useFakeTimers();
    const failed = inTurn(async () => {
      throw new Error("broken");
    });
    const next = inTurn(async () => "ran");
    await expect(failed).rejects.toThrow("broken");
    expect(await next).toBe("ran");
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("a retry after a failed save", () => {
  it.each([
    ["kanri_add_attachment", {}],
    ["kanri_add_comment", { text: "Done" }],
  ])("%s finds what the first call added and saves it", async (tool, extra) => {
    stage(staged("1"), staged("2"));
    const { call } = await setup();
    tauriFile.failSaves = true;
    await call.error(tool, { cardNumber: 7, ...extra, attachments: [staged("1")] });
    tauriFile.failSaves = false;
    await call.ok(tool as "kanri_add_comment", { cardNumber: 7, ...extra, attachments: [staged("2")] });
    expect(saved()[0]!.attachments).toHaveLength(1);
    expect(saved()[0]!.comments ?? []).toHaveLength(tool === "kanri_add_comment" ? 1 : 0);
  });
});

it("takes only a SHA-256 as a staged file's hash", async () => {
  const { call } = await setup();
  const attachments = [{ ...staged("1"), sha256: "sha-shot.png" }];
  expect(await call.error("kanri_add_attachment", { cardNumber: 7, attachments })).toContain("Invalid input");
});
