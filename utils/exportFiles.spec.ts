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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Board } from "@/types/kanban-types";
import { discardCopies, exportWithFiles, importFiles, readExportData } from "./exportFiles";
import { disk } from "./fake-tauri-fs";

vi.mock("@tauri-apps/plugin-fs", async () => {
  const fake = await import("@/utils/fake-tauri-fs");
  return {
    ...fake,
    writeTextFile: (path: string, text: string) => fake.writeFile(path, new TextEncoder().encode(text)),
    readTextFile: async (path: string) => {
      const bytes = fake.disk.files.get(path);
      if (!bytes) throw new Error("failed to read (os error 21)");
      return new TextDecoder().decode(bytes);
    },
  };
});
vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

const id = (letter: string) => letter.repeat(24);
const boards = (): Board[] => [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [
  { id: "1", name: "One", attachments: [file("a"), file("m")] },
  { id: "2", name: "Two", attachments: [file("a")] },
] }] }];
const file = (letter: string) => ({ id: letter, kind: "file" as const, name: `${letter}.txt`, fileId: id(letter), fileName: `${letter}.txt`, size: 1, addedBy: "user" as const, createdAt: "2026-12-01T00:00:00.000Z" });
const storedPaths = () => disk.paths().filter((p) => p.startsWith("/data/"));

beforeEach(() => {
  disk.reset({ [`/data/attachments/files/${id("a")}/a.txt`]: "A" });
  disk.folders.add("/out");
});

describe("exporting a folder", () => {
  it("writes the data and each file once, and names those that are missing", async () => {
    expect(await exportWithFiles("/out", "Kanri", { boards: boards() }, boards())).toEqual({ missing: ["m.txt"] });
    expect(disk.paths().filter((p) => p.startsWith("/out"))).toEqual([`/out/Kanri/attachments/${id("a")}/a.txt`, "/out/Kanri/data.json"]);
  });

  it("doesn't write into a folder that is already there", async () => {
    disk.folders.add("/out/Kanri");
    await exportWithFiles("/out", "Kanri", {}, boards());
    expect(disk.paths()).toContain("/out/Kanri 2/data.json");
  });

  it("writes no data.json when a file can't be copied", async () => {
    disk.full = true;
    await expect(exportWithFiles("/out", "Kanri", {}, boards())).rejects.toThrow("os error 28");
    expect(disk.paths()).not.toContain("/out/Kanri/data.json");
  });

  it("removes the folder it made when it fails", async () => {
    disk.full = true;
    await expect(exportWithFiles("/out", "Kanri", {}, boards())).rejects.toThrow();
    expect(disk.folders.has("/out/Kanri")).toBe(false);
    expect(disk.folders.has("/out")).toBe(true);
  });

  it("leaves a folder that was already there when it fails", async () => {
    disk.put("/out/Kanri/mine.txt", new Uint8Array());
    disk.full = true;
    await expect(exportWithFiles("/out", "Kanri", {}, boards())).rejects.toThrow();
    expect(disk.paths()).toContain("/out/Kanri/mine.txt");
    expect(disk.folders.has("/out/Kanri 2")).toBe(false);
  });

  it("names the folder it could not remove", async () => {
    disk.full = true;
    disk.locked.add("/out/Kanri");
    await expect(exportWithFiles("/out", "Kanri", {}, boards())).rejects.toMatchObject({ folder: "/out/Kanri" });
  });
});

describe("reading an export folder", () => {
  it("returns data.json", async () => {
    disk.put("/out/Kanri/data.json", new TextEncoder().encode("{}"));
    expect(await readExportData("/out/Kanri")).toEqual({ text: "{}" });
  });

  it("tells a missing data.json from one that can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await readExportData("/out")).toEqual({ problem: "missing" });
    disk.folders.add("/out/data.json");
    expect(await readExportData("/out")).toEqual({ problem: "unreadable" });
  });
});

describe("importing a folder", () => {
  beforeEach(async () => {
    await exportWithFiles("/out", "Kanri", {}, boards());
  });

  it("imports files as new copies that cards still share", async () => {
    const imported = boards();
    const result = await importFiles("/out/Kanri", imported);
    const [one, two] = imported[0]!.columns[0]!.cards;
    expect(result).toEqual({ missing: ["m.txt"], copies: [one!.attachments![0]!.fileId] });
    expect(one!.attachments![0]!.fileId).not.toBe(id("a"));
    expect(two!.attachments![0]!.fileId).toBe(one!.attachments![0]!.fileId);
    expect(one!.attachments![1]!.fileId).toBe(id("m"));
  });

  it("discards the copies of an import that was not saved, but none a board uses", async () => {
    const before = storedPaths();
    const imported = boards();
    const { copies } = await importFiles("/out/Kanri", imported);
    await discardCopies(copies, imported);
    expect(storedPaths()).toHaveLength(before.length + 1);
    await discardCopies(copies, boards());
    expect(storedPaths()).toEqual(before);
  });

  it("fails with the reason when the disk is full, and leaves nothing behind", async () => {
    const before = storedPaths();
    disk.full = true;
    await expect(importFiles("/out/Kanri", boards())).rejects.toMatchObject({ reason: "diskFull" });
    expect(storedPaths()).toEqual(before);
  });

  it("removes the copies it made when a later file fails", async () => {
    const before = storedPaths();
    disk.folders.add(`/out/Kanri/attachments/${id("m")}/m.txt`);
    await expect(importFiles("/out/Kanri", boards())).rejects.toMatchObject({ reason: "folder" });
    expect(storedPaths()).toEqual(before);
  });
});
