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

import { describe, expect, it } from "vitest";
import { findMatch, quickSearch } from "./quickSearch";

const search = (names: string[], text: string) =>
  quickSearch(names.map((name) => ({ name })), text).map((item) => item.name);
const found = (name: string, text: string) => {
  const match = findMatch(name, text)!;
  return name.slice(match.start, match.end);
};

describe("quick search", () => {
  it("puts names with a word that starts with the text first", () => {
    expect(search(["Core", "Home Renovation", "Share", "Reading List"], "re")).toEqual([
      "Home Renovation",
      "Reading List",
      "Core",
      "Share",
    ]);
  });

  it("ignores case, accents and spaces around the text", () => {
    expect(search(["Café plan", "Übersicht"], " CAFE ")).toEqual(["Café plan"]);
    expect(search(["Cafe plan"], "é")).toEqual(["Cafe plan"]);
    expect(search(["Übersicht"], "uber")).toEqual(["Übersicht"]);
  });

  it("finds text with more than one word, and after punctuation", () => {
    expect(findMatch("Fix: import crash", "import cr")?.atWordStart).toBe(true);
    expect(findMatch("(draft) notes", "draft")?.atWordStart).toBe(true);
  });

  it("returns at most five, and nothing for empty or unknown text", () => {
    expect(search(["a1", "a2", "a3", "a4", "a5", "a6"], "a")).toHaveLength(5);
    expect(search(["One"], "  ")).toEqual([]);
    expect(search(["One"], "x")).toEqual([]);
  });

  it("still finds a word start after many other matches", () => {
    const names = [...Array.from({ length: 8 }, (_, i) => `Core ${i}`), "Review"];
    expect(search(names, "re")[0]).toBe("Review");
  });

  it("marks the right text, also after accents and emoji", () => {
    expect(found("Core Review", "re")).toBe("Re");
    expect(found("Crème brûlée", "brulee")).toBe("brûlée");
    expect(found("Cre\u0300me bru\u0302le\u0301e", "bru")).toBe("bru\u0302");
    expect(found("🚀🚀 Launch", "launch")).toBe("Launch");
  });
});
