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
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import type { Card } from "@/types/kanban-types";
import { cardVersion } from "@/agent/cards";
import { useBoardsStore } from "./boards";

vi.mock("@tauri-apps/plugin-store", () => import("@/agent/fake-tauri-store"));

const file = (n: number) => ({ kind: "file" as const, fileId: String(n).repeat(24), fileName: `${n}.png`, size: n });
const link = { kind: "link" as const, url: "https://example.com/a" };
const user = { addedBy: "user" as const };

let store: ReturnType<typeof useBoardsStore>;
const card = (): Card => store.boards[0]!.columns.flatMap((c) => c.cards).find((c) => c.id === "k")!;

beforeEach(() => {
  setActivePinia(createPinia());
  store = useBoardsStore();
  store.boards = [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{ id: "k", name: "K", number: 1 }] }, { id: "d", title: "D", cards: [] }] }];
});

it("adds files and links, named after the file or address", () => {
  const added = store.addAttachments("b", "k", [file(1), { ...link, name: "Site" }, link], { addedBy: "agent", agentName: "claude-code" });
  expect(added.map((a) => a.name)).toEqual(["1.png", "Site", "https://example.com/a"]);
  expect(card().attachments).toHaveLength(3);
  expect(card().attachments![0]).toMatchObject({ kind: "file", fileId: file(1).fileId, addedBy: "agent", agentName: "claude-code" });
  expect(new Set(added.map((a) => a.id)).size).toBe(3);
});

it("adds a comment and its files in one change", () => {
  const comment = store.addComment("b", "c", "k", { author: "user", text: "", attachments: [file(1)] })!;
  expect(card().comments).toHaveLength(1);
  expect(card().attachments![0]).toMatchObject({ commentId: comment.id, addedBy: "user" });
});

it("puts a removed attachment back in its place, as the cover if it was", () => {
  const [, second] = store.addAttachments("b", "k", [file(1), file(2), file(3)], user);
  store.setCover("b", "k", second!.id);
  const removed = store.removeAttachment("b", "k", second!.id)!;
  expect(card().coverId).toBeUndefined();
  expect(card().attachments).toHaveLength(2);

  expect(store.restoreAttachment("b", "k", removed)).toBe(true);
  expect(card().attachments!.map((a) => a.name)).toEqual(["1.png", "2.png", "3.png"]);
  expect(card().coverId).toBe(second!.id);
});

it("deletes and restores a comment with its files", () => {
  store.addAttachments("b", "k", [file(1)], user);
  const comment = store.addComment("b", "c", "k", { author: "user", text: "Two", attachments: [file(2), file(3)] })!;
  const cover = card().attachments![2]!.id;
  store.setCover("b", "k", cover);

  const removed = store.deleteComment("b", "c", "k", comment.id)!;
  expect(card().comments).toEqual([]);
  expect(card().attachments!.map((a) => a.name)).toEqual(["1.png"]);
  expect(card().coverId).toBeUndefined();

  store.moveCard("b", "b", "c", "d", "k");
  expect(store.restoreComment("b", "k", removed)).toBe(true);
  expect(card().comments!.map((c) => c.text)).toEqual(["Two"]);
  expect(card().attachments!.map((a) => a.name)).toEqual(["1.png", "2.png", "3.png"]);
  expect(card().coverId).toBe(cover);
});

it("restores a comment or attachment twice without adding it again", () => {
  const [added] = store.addAttachments("b", "k", [file(1)], user);
  const removedAttachment = store.removeAttachment("b", "k", added!.id)!;
  expect(store.restoreAttachment("b", "k", removedAttachment)).toBe(true);
  expect(store.restoreAttachment("b", "k", removedAttachment)).toBe(true);
  expect(card().attachments!.map((a) => a.id)).toEqual([added!.id]);

  const comment = store.addComment("b", "c", "k", { author: "user", text: "Two", attachments: [file(2)] })!;
  const removedComment = store.deleteComment("b", "c", "k", comment.id)!;
  expect(store.restoreComment("b", "k", removedComment)).toBe(true);
  expect(store.restoreComment("b", "k", removedComment)).toBe(true);
  expect(card().comments!.map((c) => c.id)).toEqual([comment.id]);
  expect(card().attachments!.map((a) => a.name)).toEqual(["1.png", "2.png"]);
});

it("says so when restoring a comment to a card that was deleted", () => {
  store.addAttachments("b", "k", [file(1)], user);
  const comment = store.addComment("b", "c", "k", { author: "user", text: "Gone", attachments: [file(2)] })!;
  const removed = store.deleteComment("b", "c", "k", comment.id)!;
  store.deleteCard("b", "c", "k");
  expect(store.restoreComment("b", "k", removed)).toBe(false);
});

it("keeps a cover on an image when a new copy is not an image, and drops it", () => {
  const [picture, other] = store.addAttachments("b", "k", [file(1), file(2)], user);
  store.setCover("b", "k", picture!.id);
  store.replaceAttachmentFile("b", "k", other!.id, { fileId: "8".repeat(24), fileName: "8.png", size: 8 });
  expect(card().coverId).toBe(picture!.id);

  store.replaceAttachmentFile("b", "k", picture!.id, { fileId: "7".repeat(24), fileName: "7.pdf", size: 7 });
  expect(card().coverId).toBeUndefined();
});

it("leaves the card version alone when attachments and a cover change", () => {
  const before = cardVersion(card());
  const [picture] = store.addAttachments("b", "k", [file(1), link], user);
  store.setCover("b", "k", picture!.id);
  store.renameAttachment("b", "k", picture!.id, "Renamed");
  expect(cardVersion(card())).toBe(before);
});

it("says so when the card to restore to is gone", () => {
  const [added] = store.addAttachments("b", "k", [file(1)], user);
  const removed = store.removeAttachment("b", "k", added!.id)!;
  store.deleteCard("b", "c", "k");
  expect(store.restoreAttachment("b", "k", removed)).toBe(false);
});

it("says whether there was an attachment to give a new copy", () => {
  const copy = { fileId: "9".repeat(24), fileName: "9.png", size: 9 };
  const [added] = store.addAttachments("b", "k", [file(1)], user);
  expect(store.replaceAttachmentFile("b", "k", added!.id, copy)).toBe(true);
  store.removeAttachment("b", "k", added!.id);
  expect(store.replaceAttachmentFile("b", "k", added!.id, copy)).toBe(false);
  expect(store.replaceAttachmentFile("b", "gone", added!.id, copy)).toBe(false);
});

it("keeps the time an attachment was added when given one", () => {
  const createdAt = new Date("2026-12-01T09:00:00.000Z");
  expect(store.addAttachments("b", "k", [file(1)], { ...user, createdAt })[0]!.createdAt).toEqual(createdAt);
});

it("renames, and points at a new copy, without losing the rest", () => {
  const [added] = store.addAttachments("b", "k", [file(1)], user);
  store.renameAttachment("b", "k", added!.id, "  Before  ");
  store.renameAttachment("b", "k", added!.id, "   ");
  store.replaceAttachmentFile("b", "k", added!.id, { fileId: "9".repeat(24), fileName: "9.png", size: 9 });
  expect(card().attachments![0]).toMatchObject({ id: added!.id, name: "Before", fileId: "9".repeat(24), size: 9 });
});

it("duplicates a card with its own files but not those of its comments", () => {
  store.addAttachments("b", "k", [file(1)], user);
  store.addComment("b", "c", "k", { author: "user", text: "x", attachments: [file(2)] });
  store.setCover("b", "k", card().attachments![1]!.id);
  store.duplicateCard("b", "c", "k");
  const copy = store.boards[0]!.columns[0]!.cards[1]!;
  expect(copy.attachments!.map((a) => a.name)).toEqual(["1.png"]);
  expect(copy.coverId).toBeUndefined();

  store.setCover("b", "k", card().attachments![0]!.id);
  store.duplicateCard("b", "c", "k");
  expect(store.boards[0]!.columns[0]!.cards[2]!.coverId).toBe(card().coverId);
});

it("covers a card only with an image, and null removes the cover", () => {
  const [picture, pdf] = store.addAttachments("b", "k", [file(1), { ...file(2), fileName: "2.pdf" }], user);
  const [site] = store.addAttachments("b", "k", [link], user);

  store.setCover("b", "k", picture!.id);
  expect(card().coverId).toBe(picture!.id);
  const edited = store.boards[0]!.lastEdited;

  store.setCover("b", "k", pdf!.id);
  store.setCover("b", "k", site!.id);
  store.setCover("b", "k", "missing");
  expect(card().coverId).toBe(picture!.id);
  expect(store.boards[0]!.lastEdited).toBe(edited);

  store.setCover("b", "k", null);
  expect(card().coverId).toBeUndefined();
});
