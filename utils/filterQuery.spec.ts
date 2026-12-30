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
import type { Tag } from "@/types/kanban-types";
import type { FilterField } from "./cardFilter";
import { absorbTypedFilters, acceptSuggestion, isTypingValue, suggestFilters, textToSearch } from "./filterQuery";

const tags: Tag[] = [{ id: "t1", text: "Login" }, { id: "t2", text: "Release 2.0" }, { id: "t3", text: "Bugbash" }];
const names: Record<string, string> = { bug: "Bug", task: "Task", story: "Story", high: "High", week: "Next 7 days", subtasks: "Unfinished subtasks" };
const nameOf = (field: FilterField, value: string) =>
  value === "none" ? `No ${field}` : (tags.find((tag) => tag.id === value)?.text ?? names[value] ?? value);
const vocabulary = { tags, nameOf };

const suggest = (text: string) => {
  const { items, exact } = suggestFilters(text, [], vocabulary);
  return { found: items.map(({ field, value, not }) => `${not ? "-" : ""}${field}:${value}`), exact };
};
const type = (text: string) => absorbTypedFilters({ text, conditions: [] }, vocabulary);

describe("suggestions", () => {
  it("offers what the last word could mean, and knows a full name", () => {
    expect(suggest("login bug")).toEqual({ found: ["type:bug", "tag:t3"], exact: 0 });
    expect(suggest("login bu")).toEqual({ found: ["type:bug", "tag:t3"], exact: -1 });
  });

  it("keeps the words before the suggestion as text", () => {
    const { items } = suggestFilters("login bug", [], vocabulary);
    expect(acceptSuggestion({ text: "login bug", conditions: [] }, items[0]!)).toEqual({
      text: "login ",
      conditions: [{ field: "type", not: false, values: ["bug"], match: "any" }],
    });
  });

  it("finds names of several words", () => {
    expect(suggest("crash release 2.0")).toEqual({ found: ["tag:t2"], exact: 0 });
    expect(suggest("subtasks").found).toEqual(["has:subtasks"]);
  });

  it("excludes with a minus", () => {
    expect(suggest("-login")).toEqual({ found: ["-tag:t1"], exact: 0 });
    expect(suggest("-tag:log")).toEqual({ found: ["-tag:t1"], exact: -1 });
  });

  it("lists a field's values after its prefix", () => {
    expect(suggest("type:").found).toEqual(["type:story", "type:task", "type:bug", "type:none"]);
    expect(suggest("crash tag:rel").found).toEqual(["tag:t2"]);
    expect(suggest('tag:"release 2').found).toEqual(["tag:t2"]);
  });

  it("offers empty fields after no:", () => {
    expect(suggest("no:").found).toEqual(["type:none", "priority:none", "tag:none", "due:none"]);
    expect(suggest("no:priority")).toEqual({ found: ["priority:none"], exact: 0 });
  });

  it("offers nothing for one letter, or for a filter that is on", () => {
    expect(suggest("b").found).toEqual([]);
    const on = [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }];
    expect(suggestFilters("bug", on, vocabulary).items.map(({ value }) => value)).toEqual(["t3"]);
  });

  it("lists at most six values after a prefix", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `x${i}`, text: `Tag ${i}` }));
    expect(suggestFilters("tag:", [], { tags: many, nameOf }).items).toHaveLength(6);
  });
});

describe("typed filters", () => {
  it("become conditions once a space follows", () => {
    expect(type("type:bug").conditions).toEqual([]);
    expect(type("crash type:bug,task ")).toEqual({
      text: "crash ",
      conditions: [{ field: "type", not: false, values: ["bug", "task"], match: "any" }],
    });
    expect(type('-tag:"release 2.0" ')).toEqual({
      text: "",
      conditions: [{ field: "tag", not: true, values: ["t2"], match: "any" }],
    });
    expect(type("no:priority ")).toEqual({
      text: "",
      conditions: [{ field: "priority", not: false, values: ["none"], match: "any" }],
    });
  });

  it("read several at once, as when pasted", () => {
    const { text, conditions } = type("type:bug tag:login crash");
    expect(text).toBe("crash");
    expect(conditions.map(({ field, values }) => [field, ...values])).toEqual([["type", "bug"], ["tag", "t1"]]);
  });

  it("stay as text when the value or prefix is unknown", () => {
    expect(type("type:nonsense ")).toEqual({ text: "type:nonsense ", conditions: [] });
    expect(type("http://example.com ")).toEqual({ text: "http://example.com ", conditions: [] });
  });

  it("strip a finished token even when that chip is already on", () => {
    const typeOn = [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }];
    expect(absorbTypedFilters({ text: "type:bug ", conditions: typeOn }, vocabulary)).toEqual({
      text: "",
      conditions: typeOn,
    });
    const noPriorityOn = [{ field: "priority" as const, not: false, values: ["none"], match: "any" as const }];
    expect(absorbTypedFilters({ text: "no:priority ", conditions: noPriorityOn }, vocabulary)).toEqual({
      text: "",
      conditions: noPriorityOn,
    });
  });

  it("do not hide cards while they are being typed", () => {
    expect(textToSearch("crash type:bu")).toBe("crash");
    expect(isTypingValue("crash type:bu")).toBe(true);
    expect(textToSearch("note: this")).toBe("note: this");
  });
});
