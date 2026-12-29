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

import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { beforeEach, expect, it, vi } from "vitest";
import type { ComposerTranslation } from "vue-i18n";
import type { Board } from "@/types/kanban-types";
import { exportData, missingFilesMessage } from "./exportBoard";
import { disk } from "./fake-tauri-fs";

vi.mock("@tauri-apps/plugin-dialog", () => ({ ask: vi.fn(), message: vi.fn(), open: vi.fn(), save: vi.fn() }));
vi.mock("@tauri-apps/plugin-fs", async () => {
  const fake = await import("@/utils/fake-tauri-fs");
  return { ...fake, writeTextFile: (path: string, text: string) => fake.writeFile(path, new TextEncoder().encode(text)) };
});
vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

const fileId = "a".repeat(24);
const withFile: Board[] = [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [
  { id: "1", name: "One", attachments: [{ id: "a", kind: "file", name: "a.txt", fileId, fileName: "a.txt", size: 1, addedBy: "user", createdAt: "2026-12-01T00:00:00.000Z" }] },
] }] }];
const names = { file: "export.json", folder: "export", title: "Export" };
const t = ((key: string) => key) as unknown as ComposerTranslation;
const run = (boards: Board[]) => exportData({ boards }, boards, names, t, "en");

beforeEach(() => {
  vi.resetAllMocks();
  disk.reset({ [`/data/attachments/files/${fileId}/a.txt`]: "A" });
  disk.folders.add("/out");
  vi.mocked(save).mockResolvedValue("/out/export.json");
  vi.mocked(open).mockResolvedValue("/out");
});

it("saves JSON without asking when there are no files", async () => {
  expect(await run([])).toEqual({ missing: [] });
  expect(ask).not.toHaveBeenCalled();
  expect(disk.paths()).toContain("/out/export.json");
});

it("saves JSON when the user doesn't want the files", async () => {
  vi.mocked(ask).mockResolvedValue(false);
  expect(await run(withFile)).toEqual({ missing: [] });
  expect(disk.paths()).toContain("/out/export.json");
});

it("exports a folder when the user wants the files", async () => {
  vi.mocked(ask).mockResolvedValue(true);
  expect(await run(withFile)).toEqual({ missing: [] });
  expect(disk.paths()).toContain("/out/export/data.json");
  expect(save).not.toHaveBeenCalled();
});

it("returns nothing when the folder dialog is cancelled", async () => {
  vi.mocked(ask).mockResolvedValue(true);
  vi.mocked(open).mockResolvedValue(null);
  expect(await run(withFile)).toBeNull();
});

it("tells the user when the export fails half way", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ask).mockResolvedValue(true);
  disk.full = true;
  expect(await run(withFile)).toBeNull();
  expect(message).toHaveBeenCalledWith("pages.import.exportFailed", { kind: "error" });
});

it("returns the missing files for the caller's one message", async () => {
  vi.mocked(ask).mockResolvedValue(true);
  disk.files.clear();
  expect(await run(withFile)).toEqual({ missing: ["a.txt"] });
  expect(message).not.toHaveBeenCalled();
});

it("names a folder it could not remove", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ask).mockResolvedValue(true);
  disk.full = true;
  disk.locked.add("/out/export");
  expect(await run(withFile)).toBeNull();
  expect(message).toHaveBeenCalledWith("pages.import.exportFailedLeftover", { kind: "error" });
});

it("tells the user once when a JSON export fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  disk.full = true;
  expect(await run([])).toBeNull();
  expect(message).toHaveBeenCalledOnce();
});

it("names at most ten missing files", () => {
  const spy = vi.fn((key: string, values: object) => `${key}${JSON.stringify(values)}`);
  const names = Array.from({ length: 13 }, (_, i) => `${i}`);
  missingFilesMessage("k", names, spy as unknown as ComposerTranslation);
  expect(spy).toHaveBeenCalledWith("pages.import.missingNamesMore", { names: names.slice(0, 10).join(", "), count: 3 });
  spy.mockClear();
  missingFilesMessage("k", names.slice(0, 10), spy as unknown as ComposerTranslation);
  expect(spy).toHaveBeenCalledExactlyOnceWith("k", { names: names.slice(0, 10).join(", ") });
});
