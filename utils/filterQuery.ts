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

import type { Tag } from "@/types/kanban-types";
import { FILTER_FIELDS, fieldValues, isSelected, NONE, toggleValue, type BoardFilter, type FilterCondition, type FilterField } from "./cardFilter";
import { simplify } from "./quickSearch";

/** What typed text is read against. */
export interface FilterVocabulary {
  tags: Tag[];
  /** What a value is called, in the user's language. */
  nameOf: (field: FilterField, value: string) => string;
}

export interface FilterSuggestion {
  field: FilterField;
  value: string;
  not: boolean;
  /** Where the words it replaces start in the text. */
  start: number;
}

// The prefixes are the same in every language, so a filter can be typed from memory
const prefixes = [...FILTER_FIELDS, "no"].join("|");
/** A prefix at the end of the text whose value is still being typed. */
const pendingPattern = new RegExp(`(?:^|\\s)(-?)(${prefixes}):("?)([^"]*)$`, "i");
const finishedPattern = new RegExp(`(^|\\s)(-?)(${[...FILTER_FIELDS, "no"].join("|")}):("[^"]+"|[^\\s"]+)(?=\\s)`, "gi");

const plain = (text: string) => simplify(text.trim()).simple;
const maxSuggestions = 6;

/** The text without a filter that is still being typed, which should not hide every card meanwhile. */
export const textToSearch = (text: string): string => text.replace(pendingPattern, "");

export const isTypingValue = (text: string): boolean => pendingPattern.test(text);

/** The value a word means: its own name, or what it is called on screen. */
const findValue = (field: FilterField, word: string, { tags, nameOf }: FilterVocabulary) =>
  fieldValues(field, tags).find((value) => plain(value) === plain(word) || plain(nameOf(field, value)) === plain(word));

/** Turns every finished filter in the text, such as `type:bug,task `, into a condition. */
export const absorbTypedFilters = ({ text, conditions }: BoardFilter, vocabulary: FilterVocabulary): BoardFilter => {
  let next = conditions;
  let absorbed = false;
  const rest = text.replace(finishedPattern, (typed, _before, minus: string, prefix: string, list: string) => {
    const key = prefix.toLowerCase();
    if (key === "no") {
      const field = list.replaceAll('"', "").toLowerCase() as FilterField;
      if (!FILTER_FIELDS.includes(field) || field === "has") return typed;
      if (!isSelected(next, field, NONE, false)) next = toggleValue(next, field, NONE, false);
      absorbed = true;
      return "";
    }
    const field = key as FilterField;
    const values = list.replaceAll('"', "").split(",").map((word) => findValue(field, word, vocabulary));
    if (values.some((value) => value === undefined)) return typed;
    const not = minus === "-";
    for (const value of values as string[]) {
      if (!isSelected(next, field, value, not)) next = toggleValue(next, field, value, not);
    }
    absorbed = true;
    return "";
  });
  // The space that ended the last filter is not the start of a word
  return absorbed ? { text: rest.trimStart(), conditions: next } : { text, conditions };
};

/** The filters that the last words of the text could mean. `exact` is the one named in full, or -1. */
export const suggestFilters = (
  text: string,
  conditions: FilterCondition[],
  vocabulary: FilterVocabulary,
): { items: FilterSuggestion[]; exact: number } => {
  const { tags, nameOf } = vocabulary;
  const items: FilterSuggestion[] = [];
  let exact = -1;
  const add = (item: FilterSuggestion, isExact: boolean) => {
    if (isSelected(conditions, item.field, item.value, item.not)) return;
    if (items.some(({ field, value }) => field === item.field && value === item.value)) return;
    if (isExact && exact === -1) exact = items.length;
    items.push(item);
  };

  const pending = pendingPattern.exec(text);
  if (pending) {
    const [typed, minus, prefix, , rest] = pending as unknown as [string, string, string, string, string];
    const start = pending.index + (/^\s/.test(typed) ? 1 : 0);
    const word = plain(rest);
    if (prefix.toLowerCase() === "no") {
      for (const field of FILTER_FIELDS) {
        if (field !== "has" && field.startsWith(word)) add({ field, value: NONE, not: false, start }, field === word);
      }
    } else {
      const field = prefix.toLowerCase() as FilterField;
      for (const value of fieldValues(field, tags)) {
        const name = plain(nameOf(field, value));
        if (name.includes(word) || plain(value).startsWith(word)) add({ field, value, not: minus === "-", start }, name === word || plain(value) === word);
      }
    }
    return { items: items.slice(0, maxSuggestions), exact: exact < maxSuggestions ? exact : -1 };
  }

  // The longest of the last three words first, so "release 2.0" comes before "2.0"
  const starts = [...text.matchAll(/\S+/g)].map((match) => match.index).slice(-3);
  for (const start of starts) {
    const not = text[start] === "-";
    const word = plain(text.slice(not ? start + 1 : start));
    if (word.length < 2) continue;
    for (const field of FILTER_FIELDS) {
      for (const value of fieldValues(field, tags)) {
        const name = plain(nameOf(field, value));
        if (name.startsWith(word) || name.includes(` ${word}`)) add({ field, value, not, start }, name === word);
      }
    }
  }
  return { items: items.slice(0, maxSuggestions), exact: exact < maxSuggestions ? exact : -1 };
};

/** Replaces the words a suggestion came from with its condition. */
export const acceptSuggestion = ({ text, conditions }: BoardFilter, { field, value, not, start }: FilterSuggestion): BoardFilter => ({
  text: text.slice(0, start),
  conditions: isSelected(conditions, field, value, not) ? conditions : toggleValue(conditions, field, value, not),
});
