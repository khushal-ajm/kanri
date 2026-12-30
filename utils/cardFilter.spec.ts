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
import type { Card, Tag } from "@/types/kanban-types";
import {
  countWithValue,
  flipCondition,
  highlightParts,
  inheritedFields,
  matchedLine,
  matchesFilter,
  matchesText,
  searchTerms,
  toggleValue,
  withoutMissingTags,
  type FilterCondition,
  type FilterField,
} from "./cardFilter";

const finds = (text: string, card: Partial<Card>) => matchesText({ name: "Card", ...card }, searchTerms(text));

describe("matching text", () => {
  it("finds a word that a name has twice", () => {
    expect(finds("login", { name: "Login page: login button is dead" })).toBe(true);
  });

  it("does not accept letters spread over a name", () => {
    expect(finds("login", { name: "Rewrite long intro" })).toBe(false);
  });

  it("needs every word, in any order and any field", () => {
    const card: Partial<Card> = { name: "Fix the redirect", tags: [{ id: "t", text: "Login" }] };
    expect(finds("login redirect", card)).toBe(true);
    expect(finds("login crash", card)).toBe(false);
  });

  it("ignores case and accents", () => {
    expect(finds("CAFE", { name: "Café plan" })).toBe(true);
    expect(finds("required", { tags: [{ text: "Required Discussion" }] })).toBe(true);
  });

  it("searches the number, description, subtasks and attachments", () => {
    expect(finds("#142", { number: 142 })).toBe(true);
    expect(finds("safari", { description: "<p>Only in <strong>Safari</strong></p>" })).toBe(true);
    expect(finds("strong", { description: "<p>Only in <strong>Safari</strong></p>" })).toBe(false);
    expect(finds("reproduce", { tasks: [{ name: "Reproduce it", finished: false }] })).toBe(true);
    expect(finds("trace", {
      attachments: [{ id: "a", kind: "file", name: "trace.log", addedBy: "user", createdAt: "2026-12-30" }],
    })).toBe(true);
  });

  it("keeps quoted words together, even while the quote is still open", () => {
    expect(finds('"big button"', { name: "A big red button" })).toBe(false);
    expect(finds('"big red', { name: "A big red button" })).toBe(true);
  });

  it("does not join the words of two paragraphs", () => {
    expect(finds("onetwo", { description: "<p>one</p><p>two</p>" })).toBe(false);
  });

  it("reads a description again after it changes", () => {
    const card: Card = { name: "Card", description: "<p>before</p>" };
    expect(matchesText(card, ["before"])).toBe(true);
    card.description = "<p>after</p>";
    expect(matchesText(card, ["before"])).toBe(false);
    expect(matchesText(card, ["after"])).toBe(true);
  });

  it("matches every card without text", () => {
    expect(finds("  ", {})).toBe(true);
    expect(finds('""', {})).toBe(true);
  });
});

const login: Tag = { id: "t1", text: "Login" };
const docs: Tag = { id: "t2", text: "Docs" };
const old: Tag = { text: "Old" };
const tags = [login, docs, old];
// A Wednesday, half past nine in the morning
const now = new Date(2026, 11, 30, 9, 30);
const context = { tags, now };

const where = (field: FilterField, values: string[], extra: Partial<FilterCondition> = {}): FilterCondition => ({
  field,
  values,
  not: false,
  match: "any",
  ...extra,
});
const matches = (card: Partial<Card>, ...conditions: FilterCondition[]) =>
  matchesFilter({ name: "Card", ...card }, { terms: [], conditions }, context);

describe("matching conditions", () => {
  it("needs any value of a field, and every field", () => {
    const wanted = [where("type", ["bug", "task"]), where("priority", ["high"])];
    expect(matches({ type: "task", priority: "high" }, ...wanted)).toBe(true);
    expect(matches({ type: "story", priority: "high" }, ...wanted)).toBe(false);
    expect(matches({ type: "bug" }, ...wanted)).toBe(false);
  });

  it("can need all tags", () => {
    const both = where("tag", ["t1", "t2"], { match: "all" });
    expect(matches({ tags: [login, docs] }, both)).toBe(true);
    expect(matches({ tags: [login] }, both)).toBe(false);
  });

  it("excludes cards with any of the values", () => {
    const notDocs = where("tag", ["t2"], { not: true });
    expect(matches({ tags: [login, docs] }, notDocs)).toBe(false);
    expect(matches({ tags: [] }, notDocs)).toBe(true);
  });

  it("finds empty fields", () => {
    expect(matches({}, where("type", ["none"]), where("priority", ["none"]), where("tag", ["none"]), where("due", ["none"]))).toBe(true);
    expect(matches({ tags: null, dueDate: null }, where("tag", ["none"]), where("due", ["none"]))).toBe(true);
    expect(matches({ type: "bug" }, where("type", ["none"]))).toBe(false);
  });

  it("knows a renamed tag by its ID, and an old tag by its name", () => {
    expect(matches({ tags: [{ id: "t1", text: "Before the rename" }] }, where("tag", ["t1"]))).toBe(true);
    expect(matches({ tags: [{ text: "Old" }] }, where("tag", ["Old"]))).toBe(true);
  });

  it("reads due dates by the calendar", () => {
    const due = (date: Date, value: string, extra: Partial<Card> = {}) =>
      matches({ dueDate: date.toISOString(), ...extra }, where("due", [value]));
    const thisMorning = new Date(2026, 11, 30, 8);
    expect(due(thisMorning, "overdue")).toBe(true);
    expect(due(thisMorning, "today")).toBe(true);
    expect(due(thisMorning, "week")).toBe(false);
    expect(due(new Date(2026, 11, 30, 23, 59), "today")).toBe(true);
    expect(due(new Date(2026, 11, 31), "today")).toBe(false);
    expect(due(new Date(2027, 0, 6, 23, 59), "week")).toBe(true);
    expect(due(new Date(2027, 0, 7), "week")).toBe(false);
    for (const value of ["overdue", "today", "week", "none"]) expect(due(thisMorning, value, { isDueDateCompleted: true })).toBe(false);
  });

  it("finds what a card has", () => {
    expect(matches({ blockedBy: [3] }, where("has", ["blocker"]))).toBe(true);
    expect(matches({ blockedBy: [] }, where("has", ["blocker"]))).toBe(false);
    expect(matches({ tasks: [{ name: "a", finished: true }] }, where("has", ["subtasks"]))).toBe(false);
    expect(matches({ tasks: [{ name: "a", finished: false }] }, where("has", ["subtasks"]))).toBe(true);
    expect(matches({ attachments: [{ id: "a", kind: "file", name: "trace.log", addedBy: "user", createdAt: "2026-12-30" }] }, where("has", ["attachments"]))).toBe(true);
    expect(matches({}, where("has", ["attachments"]))).toBe(false);
    expect(matches({ comments: [{ id: "c", author: "user", text: "note", createdAt: "2026-12-30" }] }, where("has", ["comments"]))).toBe(true);
    expect(matches({}, where("has", ["comments"]))).toBe(false);
  });

  it("hides dividers while a filter is on", () => {
    expect(matchesFilter({ name: "---" }, { terms: ["---"], conditions: [] }, context)).toBe(false);
  });

  it("counts a value without the field's own condition", () => {
    const cards: Card[] = [
      { name: "a", type: "bug", priority: "high" },
      { name: "b", type: "task", priority: "high" },
      { name: "c", type: "task", priority: "low" },
    ];
    const query = { terms: [], conditions: [where("type", ["bug"]), where("priority", ["high"])] };
    expect(countWithValue(cards, query, "type", "task", context)).toBe(1);
    expect(countWithValue(cards, query, "priority", "low", context)).toBe(0);
  });
});

describe("changing conditions", () => {
  it("adds and removes values, and leaves no empty condition", () => {
    const one = toggleValue([], "type", "bug");
    const two = toggleValue(one, "type", "task");
    expect(two).toEqual([where("type", ["bug", "task"])]);
    expect(one).toEqual([where("type", ["bug"])]);
    expect(toggleValue(toggleValue(two, "type", "bug"), "type", "task")).toEqual([]);
  });

  it("never includes and excludes the same value", () => {
    expect(toggleValue([where("tag", ["t1", "t2"])], "tag", "t1", true)).toEqual([
      where("tag", ["t2"]),
      where("tag", ["t1"], { not: true }),
    ]);
  });

  it("flips a condition, joining the other one", () => {
    expect(flipCondition([where("tag", ["t1"]), where("tag", ["t2"], { not: true })], "tag", false)).toEqual([
      where("tag", ["t2", "t1"], { not: true }),
    ]);
  });

  it("keeps All across is → is not → is", () => {
    const allTags = [where("tag", ["t1", "t2"], { match: "all" })];
    const asNot = flipCondition(allTags, "tag", false);
    expect(asNot).toEqual([where("tag", ["t1", "t2"], { not: true, match: "all" })]);
    expect(flipCondition(asNot, "tag", true)).toEqual(allTags);
  });

  it("forgets tags the board no longer has", () => {
    const conditions = [where("tag", ["gone", "t1"]), where("tag", ["gone"], { not: true }), where("type", ["bug"])];
    expect(withoutMissingTags(conditions, tags)).toEqual([where("tag", ["t1"]), where("type", ["bug"])]);
  });
});

describe("what a new card inherits", () => {
  it("takes single values, and several tags only when all are needed", () => {
    expect(inheritedFields([where("type", ["bug"]), where("priority", ["high"]), where("tag", ["t1"])], tags)).toEqual({
      type: "bug",
      priority: "high",
      tags: [login],
    });
    expect(inheritedFields([where("tag", ["t1", "t2"], { match: "all" })], tags)).toEqual({ tags: [login, docs] });
  });

  it("takes nothing that is unclear or excluded", () => {
    expect(
      inheritedFields([where("type", ["bug", "task"]), where("priority", ["none"]), where("tag", ["t1"], { not: true }), where("due", ["today"])], tags),
    ).toEqual({});
  });
});

describe("showing why a card matched", () => {
  const marked = (text: string, search: string) =>
    highlightParts(text, searchTerms(search)).map((part) => (part.isMatch ? `[${part.text}]` : part.text)).join("");

  it("marks every place, ignoring case and accents", () => {
    expect(marked("Login page: login button", "login")).toBe("[Login] page: [login] button");
    expect(marked("Le Café fermé", "cafe ferme")).toBe("Le [Café] [fermé]");
  });

  it("joins matches that overlap", () => {
    expect(marked("important", "import portant")).toBe("[import][ant]");
    expect(marked("plain", "")).toBe("plain");
  });

  it("finds the line for a word the board does not show", () => {
    const card: Card = { name: "Redirect", description: "<p>First line</p><p>Seen after a login</p>", tasks: [{ name: "Reproduce", finished: false }] };
    expect(matchedLine(card, ["login"])).toBe("Seen after a login");
    expect(matchedLine(card, ["reproduce"])).toBe("Reproduce");
    expect(matchedLine(card, ["redirect"])).toBeNull();
  });

  it("starts a long line near the match", () => {
    const line = `${"word ".repeat(40)}needle at the end`;
    const found = matchedLine({ name: "Card", description: `<p>${line}</p>` }, ["needle"])!;
    expect(found.startsWith("…word")).toBe(true);
    expect(found.endsWith("needle at the end")).toBe(true);
    expect(found.length).toBeLessThan(60);
  });
});