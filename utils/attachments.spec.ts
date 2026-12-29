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

import { describe, expect, it } from "vitest";
import type { Attachment, Board } from "@/types/kanban-types";
import {
  attachmentBytes, canRun, cleanFileName, fileKind, formatSize, intlLocale, isBareFileName, isFileId, isWebUrl, newestFirst,
  splitName, usedFileIds,
} from "./attachments";

const file = (extra: Partial<Attachment> = {}): Attachment => ({
  id: "a1", kind: "file", name: "shot.png", fileId: "f".repeat(24), fileName: "shot.png", size: 1000, addedBy: "user",
  createdAt: "2026-12-01T09:00:00.000Z", ...extra,
});

describe("cleanFileName", () => {
  it.each([
    ["shot.png", "shot.png"],
    ["../../etc/passwd", "passwd"],
    ["C:\\Users\\me\\plan.pdf", "plan.pdf"],
    [".env", "env"],
    ["a\u202Egnp.exe", "agnp.exe"],
    ['what?<is>:"this|*.txt', "what is this.txt"],
    ["notes. ", "notes"],
    ["CON.txt", "_CON.txt"],
    ["  ", "file"],
    ["..", "file"],
    ["a".repeat(199) + " b", "a".repeat(199)],
    ["notes.txt ", "notes.txt"],
    ["CON .txt ", "_CON.txt"],
    ["CON .txt.", "_CON.txt"],
    ["nul .log ", "_nul.log"],
    ["nul:.é.", "_nul.é"],
    ["CON .tar.gz", "_CON .tar.gz"],
  ])("turns %j into %j", (name, clean) => expect(cleanFileName(name)).toBe(clean));

  it("cuts long names and keeps the extension", () => {
    const clean = cleanFileName(`${"x".repeat(400)}.docx`);
    expect(clean).toHaveLength(200);
    expect(clean.endsWith(".docx")).toBe(true);
  });

  it("keeps the name within 200 UTF-8 bytes, not only 200 characters", () => {
    const clean = cleanFileName(`${"é".repeat(150)}.docx`);
    expect(new TextEncoder().encode(clean).length).toBeLessThanOrEqual(200);
    expect(clean.endsWith(".docx")).toBe(true);
  });

  it("never cuts inside a surrogate pair", () => {
    const clean = cleanFileName("😀".repeat(100));
    expect(new TextEncoder().encode(clean).length).toBeLessThanOrEqual(200);
    expect(clean).toBe("😀".repeat(50));
  });

  it("gives the same name when cleaned again", () => {
    for (const name of ["a".repeat(199) + " b", "a".repeat(198) + ". .txt", "é".repeat(150) + ".docx", "😀".repeat(100), "a".repeat(195) + "...txt", "CON .txt ", "CON .txt.", "nul .log ", "nul:.é.", "CON .tar.gz"]) {
      const once = cleanFileName(name);
      expect(cleanFileName(once)).toBe(once);
      expect(once).not.toMatch(/^(con|prn|aux|nul|com\d|lpt\d) *(\.|$)/i);
    }
  });
});

it("accepts only Kanri's own file IDs and bare names, so an import can't leave the folder", () => {
  expect(isFileId("tz4a98xxat96iws9zmbrgj3a")).toBe(true);
  expect(isFileId("0123456789abcdef0123456789abcdef")).toBe(true);
  for (const id of ["", "..", "a/b", "../../../../../../secret", "UPPERCASE0123456789abcd"]) expect(isFileId(id)).toBe(false);
  expect(isBareFileName("shot.png")).toBe(true);
  for (const name of ["", "..", "a/b.png", "a\\b.png"]) expect(isBareFileName(name)).toBe(false);
});

it("accepts only web links", () => {
  expect(isWebUrl("https://example.com/a")).toBe(true);
  for (const url of ["file:///etc/passwd", "javascript:alert(1)", "example.com", ""]) expect(isWebUrl(url)).toBe(false);
});

it("knows how each file is previewed", () => {
  const kind = (fileName: string) => fileKind(file({ fileName }));
  expect(["a.PNG", "a.svg", "a.mov", "a.mp3", "a.log", "a.html", "a.pdf", "a.zip", "a"].map(kind)).toEqual([
    "image", "image", "video", "audio", "text", "text", "pdf", "archive", "other",
  ]);
  expect(fileKind({ kind: "link" })).toBe("link");
});

it("knows which files can run when opened", () => {
  for (const name of ["a.sh", "a.EXE", "a.command", "a.html", "a.svg", "a.js", "tool"]) expect(canRun(name)).toBe(true);
  for (const name of ["a.png", "a.pdf", "a.log", "a.mov"]) expect(canRun(name)).toBe(false);
  // Anything not known to be harmless asks, including script types the old list missed
  for (const name of ["a.wsf", "a.pif", "a.terminal", "a.inetloc", "a.docm", "a.xlsm", "a.xyz", "a.htaccess"]) expect(canRun(name)).toBe(true);
  // OpenDocument files can carry macros, so they ask like the other office formats
  for (const name of ["a.odt", "a.ods", "a.odp"]) expect(canRun(name)).toBe(true);
  for (const name of ["a.jpg", "a.gif", "a.mp4", "a.mp3", "a.zip", "a.md", "a.json", "a.csv", "a.docx", "a.xlsx", "a.pptx", "a.epub", "a.webp"]) {
    expect(canRun(name)).toBe(false);
  }
});

it("writes sizes as people read them", () => {
  expect([0, 900, 184_220, 1_800_000, 64_000_000_000].map((n) => formatSize(n, "en"))).toEqual(["0 KB", "1 KB", "184 KB", "1.8 MB", "64 GB"]);
  expect(formatSize(999_499, "en")).toBe("999 KB");
  expect(formatSize(999_999, "en")).toBe("1 MB");
  expect(formatSize(999_999_999, "en")).toBe("1 GB");
});

// The app's codes use an underscore, which Intl refuses with a RangeError
it.each(["pt_br", "zh_cn"])("writes sizes in the app's %s locale", (locale) => {
  expect(formatSize(1_800_000, locale)).toBe(formatSize(1_800_000, locale.replace("_", "-")));
  expect(() => new Intl.RelativeTimeFormat(intlLocale(locale))).not.toThrow();
});

it("splits a long name so its end stays visible, keeping characters whole", () => {
  expect(splitName("short.png")).toEqual(["short.png", ""]);
  expect(splitName("a long name of a customer call.docx")).toEqual(["a long name of a customer", " call.docx"]);
  // An emoji of several code points and a letter with a separate accent, both on the cut
  const family = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}";
  const accent = "e\u0301";
  expect(splitName(`${"a".repeat(20)}${family}123456789`)).toEqual(["a".repeat(20), `${family}123456789`]);
  expect(splitName(`${"a".repeat(20)}${accent}123456789`)).toEqual(["a".repeat(20), `${accent}123456789`]);
});

it("sorts newest first without changing the list", () => {
  const old = file({ id: "old" });
  const fresh = file({ id: "new", createdAt: new Date("2026-12-02T09:00:00.000Z") });
  const list = [old, fresh];
  expect(newestFirst(list).map((a) => a.id)).toEqual(["new", "old"]);
  expect(list[0]).toBe(old);
});

it("counts a file shared by two cards once", () => {
  const card = (id: string, attachments: Attachment[]) => ({ id, name: id, attachments });
  const boards: Board[] = [{ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [
    card("one", [file()]), card("two", [file({ id: "a2" }), file({ id: "a3", fileId: "g".repeat(24), size: 50 })]),
  ] }] }];
  expect(attachmentBytes(boards)).toBe(1050);
  expect(usedFileIds(boards)).toEqual(new Set(["f".repeat(24), "g".repeat(24)]));
});
