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

const appDataDir = vi.fn(async () => "/data");
const join = vi.fn(async (...parts: string[]) => parts.join("/"));

vi.mock("@tauri-apps/plugin-fs", () => import("@/utils/fake-tauri-fs"));
vi.mock("@tauri-apps/api/path", () => ({ appDataDir, join }));
vi.mock("@tauri-apps/api/core", () => ({ convertFileSrc: (path: string) => `asset:${path}` }));

const file = { fileId: "u".repeat(24), fileName: "x.png" };
const path = `/data/attachments/files/${file.fileId}/x.png`;

beforeEach(async () => {
  vi.resetModules(); // the data folder path is remembered by the module
  appDataDir.mockClear();
  join.mockClear();
  // Imported after the reset, so it is the same fake disk the module under test gets
  (await import("./fake-tauri-fs")).disk.reset({ [path]: "pixels" });
});

it("asks for the data folder once, and again only after a failure", async () => {
  const { filePath } = await import("./attachmentFiles");
  appDataDir.mockRejectedValueOnce(new Error("not ready"));
  await expect(filePath(file)).rejects.toThrow("not ready");
  expect(await filePath(file)).toBe(path);
  expect(await filePath(file)).toBe(path);
  expect(appDataDir).toHaveBeenCalledTimes(2);
});

it("gives a file's address only when the file is there, building its path once", async () => {
  const { existingFileUrl } = await import("./attachmentFiles");
  expect(await existingFileUrl(file)).toBe(`asset:${path}`);
  expect(join).toHaveBeenCalledTimes(1);
  expect(await existingFileUrl({ ...file, fileName: "gone.png" })).toBe("");
  expect(await existingFileUrl({})).toBe("");
});
