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

import type { Card, Tag } from "@/types/kanban-types";
import { hiddenLines, isBoardTag } from "./cardText";
import { CARD_PRIORITY_VALUES, CARD_TYPE_VALUES, isDivider } from "./cardValues";
import { isOverdue } from "./dueDate";
import { simplify } from "./quickSearch";

export const FILTER_FIELDS = ["type", "priority", "tag", "due", "has"] as const;
export type FilterField = (typeof FILTER_FIELDS)[number];

/** The value for cards where the field is empty. */
export const NONE = "none";

/** There is at most one for each field and `not`. */
export interface FilterCondition {
  field: FilterField;
  /** Matches the cards with none of the values. */
  not: boolean;
  /** Card types, priorities, tag keys, or the values of `fieldValues`. */
  values: string[];
  /** Whether a card needs any or all of the values. Only a card's tags and what it has can be several. */
  match: "any" | "all";
}

export interface BoardFilter {
  text: string;
  conditions: FilterCondition[];
}

export const emptyFilter = (): BoardFilter => ({ text: "", conditions: [] });

/** What a tag is called in a filter. Old tags have no ID. */
export const tagKey = (tag: Tag) => tag.id ?? tag.text;

/** Whether a card can have several values of the field. */
export const canHaveSeveral = (field: FilterField) => field === "tag" || field === "has";

/** Everything a field can be filtered by, in the order to show it. */
export const fieldValues = (field: FilterField, tags: Tag[]): string[] => {
  if (field === "type") return [...CARD_TYPE_VALUES, NONE];
  if (field === "priority") return [...CARD_PRIORITY_VALUES, NONE];
  if (field === "tag") return [...tags.map(tagKey), NONE];
  if (field === "due") return ["overdue", "today", "week", NONE];
  return ["blocker", "subtasks", "attachments", "comments"];
};

/** The words to look for, ready to compare. Quotes keep words together. */
export const searchTerms = (text: string): string[] =>
  (text.match(/"[^"]*"?|[^\s"]+/g) ?? []).map((term) => simplify(term.replaceAll('"', "").trim()).simple).filter((term) => term !== "");

/** What the board shows of a card. */
const shownText = (card: Card) =>
  [card.name, card.number ? `#${card.number}` : "", ...(card.tags ?? []).map((tag) => tag.text)].join("\n");

/** Whether every word is somewhere in the card. */
export const matchesText = (card: Card, terms: string[]): boolean => {
  if (terms.length === 0) return true;
  const text = simplify([shownText(card), ...hiddenLines(card)].join("\n")).simple;
  return terms.every((term) => text.includes(term));
};

/** What a card is compared with. */
export interface FilterQuery {
  terms: string[];
  conditions: FilterCondition[];
}

/** What a card's fields are read against. */
export interface FilterContext {
  /** The board's tags. */
  tags: Tag[];
  now: Date;
}

const startOfDay = (date: Date, daysLater = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysLater).getTime();

const isDue = (card: Card, value: string, now: Date): boolean => {
  if (!card.dueDate || card.isDueDateCompleted) return false;
  const due = new Date(card.dueDate).getTime();
  if (value === "overdue") return isOverdue(card.dueDate, now);
  if (value === "today") return due >= startOfDay(now) && due < startOfDay(now, 1);
  // Up to the end of the seventh day from today
  return due > now.getTime() && due < startOfDay(now, 8);
};

const hasPart = (card: Card, value: string): boolean => {
  if (value === "blocker") return !!card.blockedBy?.length;
  if (value === "subtasks") return !!card.tasks?.some((task) => !task.finished);
  if (value === "attachments") return !!card.attachments?.length;
  return !!card.comments?.length;
};

export const hasValue = (card: Card, field: FilterField, value: string, { tags, now }: FilterContext): boolean => {
  if (field === "type") return (card.type ?? NONE) === value;
  if (field === "priority") return (card.priority ?? NONE) === value;
  if (field === "due") return value === NONE ? !card.dueDate : isDue(card, value, now);
  if (field === "has") return hasPart(card, value);
  if (value === NONE) return !card.tags?.length;
  const tag = tags.find((boardTag) => tagKey(boardTag) === value);
  return !!tag && !!card.tags?.some((cardTag) => isBoardTag(cardTag, tag));
};

const matchesCondition = (card: Card, { field, not, values, match }: FilterCondition, context: FilterContext) => {
  const has = (value: string) => hasValue(card, field, value, context);
  if (not) return !values.some(has);
  return match === "all" ? values.every(has) : values.some(has);
};

export const matchesFilter = (card: Card, { terms, conditions }: FilterQuery, context: FilterContext): boolean =>
  !isDivider(card) && conditions.every((condition) => matchesCondition(card, condition, context)) && matchesText(card, terms);

/** How many cards have the value, given the text and the other fields. */
export const countWithValue = (
  cards: Card[],
  { terms, conditions }: FilterQuery,
  field: FilterField,
  value: string,
  context: FilterContext,
): number => {
  const query = { terms, conditions: conditions.filter((condition) => condition.field !== field) };
  return cards.filter((card) => hasValue(card, field, value, context) && matchesFilter(card, query, context)).length;
};

export const isSelected = (conditions: FilterCondition[], field: FilterField, value: string, not = false) =>
  conditions.some((c) => c.field === field && c.not === not && c.values.includes(value));

/** Adds or removes a value. A value is never both included and excluded. */
export const toggleValue = (conditions: FilterCondition[], field: FilterField, value: string, not = false): FilterCondition[] => {
  const adding = !isSelected(conditions, field, value, not);
  const next = conditions.map((c) => (c.field === field ? { ...c, values: c.values.filter((v) => v !== value) } : c));
  const own = next.find((c) => c.field === field && c.not === not);
  if (adding && own) own.values.push(value);
  else if (adding) next.push({ field, not, values: [value], match: "any" });
  return next.filter((c) => c.values.length > 0);
};

/** Turns "is" into "is not" or back, joining a condition that is there already. */
export const flipCondition = (conditions: FilterCondition[], field: FilterField, not: boolean): FilterCondition[] => {
  const own = conditions.find((c) => c.field === field && c.not === not);
  if (!own) return conditions;
  const other = conditions.find((c) => c.field === field && c.not !== not);
  const values = [...new Set([...(other?.values ?? []), ...own.values])];
  const flipped: FilterCondition = { field, not: !not, values, match: other?.match ?? own.match };
  return conditions.filter((c) => c !== other).map((c) => (c === own ? flipped : c));
};

/** Leaves out tags that the board no longer has. */
export const withoutMissingTags = (conditions: FilterCondition[], tags: Tag[]): FilterCondition[] => {
  const known = new Set(fieldValues("tag", tags));
  return conditions
    .map((c) => (c.field === "tag" ? { ...c, values: c.values.filter((value) => known.has(value)) } : c))
    .filter((c) => c.values.length > 0);
};

/** What a new card takes from the filter: only the values that leave no doubt. */
export const inheritedFields = (conditions: FilterCondition[], tags: Tag[]): Pick<Card, "type" | "priority" | "tags"> => {
  const fields: Pick<Card, "type" | "priority" | "tags"> = {};
  for (const { field, not, values, match } of conditions) {
    if (not || values.includes(NONE) || (values.length > 1 && match === "any")) continue;
    if (field === "type") fields.type = values[0] as Card["type"];
    if (field === "priority") fields.priority = values[0] as Card["priority"];
    if (field === "tag") fields.tags = tags.filter((tag) => values.includes(tagKey(tag))).map((tag) => ({ ...tag }));
  }
  return fields;
};

/** Splits a text into the parts that match the terms and those between them, in order. */
export const highlightParts = (text: string, terms: string[]): { text: string; isMatch: boolean }[] => {
  const { simple, positions } = simplify(text);
  const at = (index: number) => positions?.[index] ?? index;
  const ranges: [number, number][] = [];
  for (const term of terms) {
    for (let i = simple.indexOf(term); i !== -1; i = simple.indexOf(term, i + term.length)) ranges.push([at(i), at(i + term.length)]);
  }
  ranges.sort((a, b) => a[0] - b[0]);

  const parts: { text: string; isMatch: boolean }[] = [];
  let done = 0;
  for (const [start, end] of ranges) {
    const from = Math.max(start, done);
    if (end <= from) continue;
    if (from > done) parts.push({ text: text.slice(done, from), isMatch: false });
    parts.push({ text: text.slice(from, end), isMatch: true });
    done = end;
  }
  if (done < text.length) parts.push({ text: text.slice(done), isMatch: false });
  return parts;
};

/** The line that explains a match the board would not show, cut to start near it. */
export const matchedLine = (card: Card, terms: string[]): string | null => {
  const shown = simplify(shownText(card)).simple;
  const term = terms.find((wanted) => !shown.includes(wanted));
  if (!term) return null;
  for (const line of hiddenLines(card)) {
    const { simple, positions } = simplify(line);
    const index = simple.indexOf(term);
    if (index === -1) continue;
    const start = Math.max(0, (positions?.[index] ?? index) - 30);
    // From the start of a word, so no word is cut in half
    const from = start === 0 ? 0 : line.indexOf(" ", start) + 1;
    return `${from > 0 ? "…" : ""}${line.slice(from).trim()}`;
  }
  return null;
};