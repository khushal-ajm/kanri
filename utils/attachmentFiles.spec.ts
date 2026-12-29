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

import { Blob as NodeBlob } from "node:buffer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Board } from "@/types/kanban-types";
import {
  adoptStagedFile, attachmentsTidied, cleanAttachments, deleteAllAttachments, discardFile, fileExists, filePath,
  markAttachmentsTidied, readTextStart, storeFile,
} from "./attachmentFiles";
import { disk } from "./fake-tauri-fs";

vi.mock("@tauri-apps/plugin-fs", () => import("@/utils/fake-tauri-fs"));
vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

const root = "/data/attachments";
const used = "u".repeat(24);
const other = "o".repeat(24);
const boardUsing = (...ids: string[]): Board[] => [{
  id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{
    id: "k", name: "K",
    attachments: ids.map((fileId) => ({ id: fileId, kind: "file" as const, name: "x", fileId, fileName: "x.txt", size: 1, addedBy: "user" as const, createdAt: "2026-12-01T00:00:00.000Z" })),
  }] }],
}];

// jsdom's own can't be read
const blob = (bytes: Uint8Array) => new NodeBlob([bytes]) as unknown as Blob;
const megabytes = (count: number) => new Uint8Array(count * 1024 * 1024).fill(7);

beforeEach(() => disk.reset({ "/home/me/shot.png": "pixels" }));

describe("storing", () => {
  it("keeps its own copy of a file", async () => {
    const stored = await storeFile({ path: "/home/me/shot.png" });
    expect(stored).toEqual({ fileId: expect.stringMatching(/^[a-z0-9]{24}$/), fileName: "shot.png", size: 6 });
    expect(await filePath(stored)).toBe(`${root}/files/${stored.fileId}/shot.png`);
    expect(disk.paths()).toEqual([`${root}/files/${stored.fileId}/shot.png`, "/home/me/shot.png"]);
  });

  it("stores a pasted file under a cleaned name", async () => {
    const stored = await storeFile({ name: "../a:b.png", blob: blob(new Uint8Array([1, 2])) });
    expect(stored).toMatchObject({ fileName: "a b.png", size: 2 });
  });

  it("writes a large pasted file in parts, and says how far it is", async () => {
    const bytes = megabytes(20);
    bytes[bytes.length - 1] = 9;
    const progress = vi.fn();
    const stored = await storeFile({ name: "a.mov", blob: blob(bytes) }, progress);
    const copy = disk.files.get(await filePath(stored))!;
    expect(stored.size).toBe(bytes.length);
    expect([copy.length, copy[0], copy.at(-1)]).toEqual([bytes.length, 7, 9]);
    expect(progress.mock.calls.map(([copied, total]) => [copied / 1024 / 1024, total])).toEqual(
      [[8, bytes.length], [16, bytes.length], [20, bytes.length]],
    );
  });

  it("stores an empty pasted file", async () => {
    const stored = await storeFile({ name: "empty.txt", blob: blob(new Uint8Array()) });
    expect(stored.size).toBe(0);
    expect(disk.paths()).toContain(`${root}/files/${stored.fileId}/empty.txt`);
  });

  it("gives up on a pasted file that ends too soon, instead of reading on forever", async () => {
    let reads = 0;
    // It does go on after a while, so a loop ends the test too
    const slice = () => blob(new Uint8Array(++reads > 5 ? 4 : 0));
    const source = { name: "a.mov", blob: { size: 4, slice } as unknown as Blob };
    await expect(storeFile(source)).rejects.toMatchObject({ reason: "unreadable" });
    expect(reads).toBe(1);
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);
  });

  it("leaves nothing of a pasted file when the disk fills up halfway, or it is cancelled", async () => {
    const source = { name: "a.mov", blob: blob(megabytes(20)) };
    await expect(storeFile(source, () => (disk.full = true))).rejects.toMatchObject({ reason: "diskFull" });
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);

    disk.full = false;
    const cancel = new AbortController();
    const progress = vi.fn(() => cancel.abort());
    await expect(storeFile(source, progress, cancel.signal)).rejects.toThrow();
    expect(progress).toHaveBeenCalledOnce();
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);
  });

  it("refuses folders and missing files, and leaves nothing behind", async () => {
    await expect(storeFile({ path: "/home/me" })).rejects.toMatchObject({ reason: "folder" });
    await expect(storeFile({ path: "/home/me/gone" })).rejects.toMatchObject({ reason: "missing" });
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);
  });

  it("removes the partial copy when the disk is full", async () => {
    disk.full = true;
    await expect(storeFile({ path: "/home/me/shot.png" })).rejects.toMatchObject({ reason: "diskFull" });
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);
  });

  it("removes a file that was never used", async () => {
    await discardFile((await storeFile({ path: "/home/me/shot.png" })).fileId);
    expect(disk.paths()).toEqual(["/home/me/shot.png"]);
  });
});

describe("files an agent staged", () => {
  const staged = { fileId: "5".repeat(32), fileName: "run.log", size: 4 };

  it("are moved into place once", async () => {
    disk.reset({ [`${root}/incoming/${staged.fileId}/run.log`]: "done" });
    expect(await adoptStagedFile(staged)).toEqual(staged);
    expect(disk.paths()).toEqual([`${root}/files/${staged.fileId}/run.log`]);
    await expect(adoptStagedFile(staged)).rejects.toMatchObject({ reason: "missing" });
  });

  it("are not put over a file already there", async () => {
    disk.reset({ [`${root}/incoming/${staged.fileId}/run.log`]: "done", [`${root}/files/${staged.fileId}/run.log`]: "kept" });
    await expect(adoptStagedFile(staged)).rejects.toMatchObject({ reason: "unreadable" });
    expect(disk.paths()).toEqual([`${root}/files/${staged.fileId}/run.log`, `${root}/incoming/${staged.fileId}/run.log`]);
  });

  it("are refused if the ID, name or size is wrong", async () => {
    disk.reset({ [`${root}/incoming/${staged.fileId}/run.log`]: "done" });
    for (const bad of [{ fileId: "../files" }, { fileName: "../x" }, { size: 5 }]) {
      await expect(adoptStagedFile({ ...staged, ...bad })).rejects.toMatchObject({ reason: "missing" });
    }
  });
});

it("reads only the start of a text file", async () => {
  disk.reset({ [`${root}/files/${used}/a.log`]: "abcdef" });
  const file = { fileId: used, fileName: "a.log" };
  expect(await readTextStart(file, 4)).toEqual({ text: "abcd", cut: true });
  expect(await readTextStart(file)).toEqual({ text: "abcdef", cut: false });
});

it("leaves out a character cut in half at the end of a preview", async () => {
  disk.reset({ [`${root}/files/${used}/a.log`]: "ab€cd" });
  const file = { fileId: used, fileName: "a.log" };
  expect(await readTextStart(file, 3)).toEqual({ text: "ab", cut: true });
  expect(await readTextStart(file, 5)).toEqual({ text: "ab€", cut: true });
});

it("says when the startup tidying is over", async () => {
  const resolved = vi.fn();
  const waiting = attachmentsTidied.then(resolved);
  await Promise.resolve();
  expect(resolved).not.toHaveBeenCalled();
  markAttachmentsTidied();
  await waiting;
  expect(resolved).toHaveBeenCalled();
});

describe("cleaning up", () => {
  const today = new Date(2026, 11, 29);

  it("does nothing before the first attachment", async () => {
    await expect(cleanAttachments([], today)).resolves.toBeUndefined();
  });

  it("moves unused files to the trash and deletes old trash", async () => {
    disk.reset({
      [`${root}/files/${used}/x.txt`]: "1",
      [`${root}/files/${other}/x.txt`]: "2",
      [`${root}/trash/2026-11-28/${"a".repeat(24)}/x.txt`]: "31 days",
      [`${root}/trash/2026-11-30/${"b".repeat(24)}/x.txt`]: "29 days",
    });
    await cleanAttachments(boardUsing(used), today);
    expect(disk.paths()).toEqual([
      `${root}/files/${used}/x.txt`,
      `${root}/trash/2026-11-30/${"b".repeat(24)}/x.txt`,
      `${root}/trash/2026-12-29/${other}/x.txt`,
    ]);
  });

  it("brings a file back from the trash when a card uses it again", async () => {
    disk.reset({ [`${root}/trash/2026-12-20/${used}/x.txt`]: "1" });
    await cleanAttachments(boardUsing(used), today);
    expect(await fileExists({ fileId: used, fileName: "x.txt" })).toBe(true);
  });

  it("clears what was left half done on an earlier day", async () => {
    disk.reset({ [`${root}/incoming/${other}/x.txt`]: "half" });
    await cleanAttachments([], today);
    expect(disk.paths()).toEqual([]);
  });

  it("trashes and deletes nothing when there are no boards, as a damaged data file loads that way", async () => {
    const kept = [`${root}/files/${used}/x.txt`, `${root}/trash/2026-11-01/${other}/x.txt`];
    disk.reset(Object.fromEntries([...kept, `${root}/incoming/${other}/x.txt`].map((path) => [path, "1"])));
    await cleanAttachments([], today);
    expect(disk.paths()).toEqual(kept);
  });

  it("restores a file over an empty folder left in its place", async () => {
    disk.reset({ [`${root}/trash/2026-11-01/${used}/x.txt`]: "1" });
    disk.folders.add(`${root}/files`).add(`${root}/files/${used}`);
    await cleanAttachments(boardUsing(used), today);
    expect(disk.paths()).toEqual([`${root}/files/${used}/x.txt`]);
  });

  it("leaves alone what Kanri did not put there", async () => {
    const strays = [`${root}/files/.DS_Store`, `${root}/trash/.DS_Store`, `${root}/trash/keep/x.txt`];
    disk.reset(Object.fromEntries(strays.map((path) => [path, "1"])));
    disk.put(`${root}/files/${other}/x.txt`, new Uint8Array(1));
    await cleanAttachments(boardUsing(), today);
    expect(disk.paths()).toEqual([...strays, `${root}/trash/2026-12-29/${other}/x.txt`].sort());
  });

  it("carries on past a file that will not move", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const stuck = "a".repeat(24);
    disk.reset({ [`${root}/files/${stuck}/x.txt`]: "1", [`${root}/files/${other}/x.txt`]: "2" });
    disk.locked.add(`${root}/files/${stuck}`);
    await cleanAttachments(boardUsing(), today);
    expect(disk.paths()).toEqual([`${root}/files/${stuck}/x.txt`, `${root}/trash/2026-12-29/${other}/x.txt`]);
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("trash attachment"), expect.any(Error));
    logged.mockRestore();
  });

  it("keeps old trash while a used file in it cannot be brought back", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    disk.reset({ [`${root}/trash/2026-11-01/${used}/x.txt`]: "1" });
    disk.locked.add(`${root}/trash/2026-11-01/${used}`);
    disk.put(`${root}/files/${other}/x.txt`, new Uint8Array(1));
    await cleanAttachments(boardUsing(used), today);
    expect(disk.paths()).toEqual([
      `${root}/trash/2026-11-01/${used}/x.txt`,
      `${root}/trash/2026-12-29/${other}/x.txt`,
    ]);
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("restore attachment"), expect.any(Error));
    logged.mockRestore();
  });

  it("deletes everything with all data", async () => {
    disk.reset({ [`${root}/files/${used}/x.txt`]: "1" });
    await deleteAllAttachments();
    await deleteAllAttachments();
    expect(disk.paths()).toEqual([]);
  });
});
