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

import { beforeEach, expect, it, vi } from "vitest";
import { AttachmentFileError, discardFile, storeFile, type FileSource, type StoredFile } from "@/utils/attachmentFiles";
import { useFileCopies } from "./useFileCopies";

vi.mock("@/utils/attachmentFiles", async (original) => ({
  ...(await original<typeof import("@/utils/attachmentFiles")>()),
  storeFile: vi.fn(),
  discardFile: vi.fn(),
}));

const stored = (name: string): StoredFile => ({ fileId: name.repeat(24).slice(0, 24), fileName: name, size: 1 });
/** Resolves each copy by hand. */
const held = () => {
  const finish = new Map<string, (result: StoredFile | Error) => void>();
  vi.mocked(storeFile).mockImplementation((source: FileSource) => new Promise((resolve, reject) => {
    finish.set((source as { path: string }).path, (r) => (r instanceof Error ? reject(r) : resolve(r)));
  }));
  return finish;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});

it("shows a copy only once it has taken half a second", async () => {
  const finish = held();
  const { copies, storeAll } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card");
  expect(copies.value).toEqual([]);
  await vi.advanceTimersByTimeAsync(500);
  expect(copies.value).toMatchObject([{ owner: "card", name: "a", status: "copying" }]);
  finish.get("a")!(stored("a"));
  expect(await result).toEqual({ stored: [stored("a")], failed: [], cancelled: [] });
  expect(copies.value).toEqual([]);
});

it("keeps the files that worked and shows why the others didn't", async () => {
  const finish = held();
  const { copies, storeAll, dismiss } = useFileCopies();
  const result = storeAll([{ path: "a" }, { path: "b" }], "card");
  finish.get("a")!(new AttachmentFileError("diskFull"));
  finish.get("b")!(stored("b"));
  expect(await result).toEqual({ stored: [stored("b")], failed: [{ source: { path: "a" }, reason: "diskFull" }], cancelled: [] });
  expect(copies.value).toMatchObject([{ name: "a", status: "failed", reason: "diskFull" }]);
  dismiss(copies.value[0]!.key);
  expect(copies.value).toEqual([]);
});

it("throws a cancelled copy away when it ends", async () => {
  const finish = held();
  const { copies, storeAll, dismiss } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card");
  await vi.advanceTimersByTimeAsync(500);
  dismiss(copies.value[0]!.key);
  finish.get("a")!(stored("a"));
  expect(await result).toEqual({ stored: [], failed: [], cancelled: [{ path: "a" }] });
  expect(discardFile).toHaveBeenCalledWith(stored("a").fileId);
});

it("keeps progress reported before the row shows", async () => {
  let report: ((copied: number, total: number) => void) | undefined;
  let finish: ((result: StoredFile) => void) | undefined;
  vi.mocked(storeFile).mockImplementation((_source, onProgress) => new Promise((resolve) => {
    report = onProgress;
    finish = resolve;
  }));
  const { copies, storeAll } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card");
  report!(50, 100);
  await vi.advanceTimersByTimeAsync(500);
  expect(copies.value).toMatchObject([{ name: "a", copied: 50, total: 100 }]);
  finish!(stored("a"));
  await result;
});

it("drops a cancelled copy that then fails, without reporting it", async () => {
  const finish = held();
  const { copies, storeAll, dismiss } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card");
  await vi.advanceTimersByTimeAsync(500);
  dismiss(copies.value[0]!.key);
  finish.get("a")!(new AttachmentFileError("diskFull"));
  expect(await result).toEqual({ stored: [], failed: [], cancelled: [{ path: "a" }] });
  expect(copies.value).toEqual([]);
});

it("tells a copy under way that it is cancelled", async () => {
  const finish = held();
  const { copies, storeAll, dismiss } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card");
  const signal = vi.mocked(storeFile).mock.calls[0]![2]!;
  await vi.advanceTimersByTimeAsync(500);
  expect(signal.aborted).toBe(false);
  dismiss(copies.value[0]!.key);
  expect(signal.aborted).toBe(true);
  finish.get("a")!(stored("a"));
  await result;
});

it("hands over each file as it finishes, with its place among the others", async () => {
  const finish = held();
  const { storeAll } = useFileCopies();
  const onStored = vi.fn();
  const result = storeAll([{ path: "a" }, { path: "b" }], "card", { onStored });
  finish.get("b")!(stored("b"));
  await vi.advanceTimersByTimeAsync(0);
  expect(onStored.mock.calls).toEqual([[stored("b"), 1]]);
  finish.get("a")!(stored("a"));
  await result;
  expect(onStored.mock.calls).toEqual([[stored("b"), 1], [stored("a"), 0]]);
});

it("leaves a failure to whoever asked, when they show it themselves", async () => {
  const finish = held();
  const { copies, storeAll } = useFileCopies();
  const result = storeAll([{ path: "a" }], "card", { showFailures: false });
  finish.get("a")!(new AttachmentFileError("missing"));
  expect((await result).failed).toEqual([{ source: { path: "a" }, reason: "missing" }]);
  expect(copies.value).toEqual([]);
});
