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

import { useNow, watchDebounced } from "@vueuse/core";
import { computed, onBeforeUnmount, ref, shallowReactive, watch, type InjectionKey, type Ref } from "vue";
import { useBoardsStore } from "@/stores/boards";
import { useLastFiltersStore } from "@/stores/lastFilters";
import type { Board, Card, Tag } from "@/types/kanban-types";
import {
  countWithValue,
  emptyFilter,
  flipCondition,
  inheritedFields,
  matchesFilter,
  searchTerms,
  toggleValue,
  withoutMissingTags,
  type BoardFilter,
  type FilterCondition,
  type FilterField,
  type FilterQuery,
} from "@/utils/cardFilter";
import { isBoardTag } from "@/utils/cardText";
import { isDivider } from "@/utils/cardValues";
import { textToSearch } from "@/utils/filterQuery";

/** Each board's filter, by board ID, kept until Kanri closes so leaving the board does not lose it. */
const filters = shallowReactive(new Map<string, BoardFilter>());
/** New cards that don't match, by board ID, shown until that board's filter changes. */
const keptByBoard = shallowReactive(new Map<string, Set<string>>());

/** What the board shows, and the only way to change it. */
export const useBoardFilter = (board: Ref<Board | null>) => {
  // Keeps "overdue" and "today" right while the board stays open
  const now = useNow({ interval: 60_000 });

  const cards = computed(() => (board.value?.columns ?? []).flatMap((column) => column.cards).filter((card) => !isDivider(card)));
  // Old boards can have tags on cards that are missing from the board's own list
  const tags = computed(() => {
    const all: Tag[] = [...(board.value?.globalTags ?? [])];
    for (const card of cards.value) {
      for (const tag of card.tags ?? []) if (!all.some((known) => isBoardTag(tag, known))) all.push(tag);
    }
    return all;
  });
  const context = computed(() => ({ tags: tags.value, now: now.value }));

  const filter = computed<BoardFilter>(() => {
    const { text, conditions } = filters.get(board.value?.id ?? "") ?? emptyFilter();
    return { text, conditions: withoutMissingTags(conditions, tags.value) };
  });
  const query = computed<FilterQuery>(() => ({ terms: searchTerms(textToSearch(filter.value.text)), conditions: filter.value.conditions }));
  const isOn = computed(() => query.value.terms.length > 0 || query.value.conditions.length > 0);

  const matching = (wanted: FilterQuery) => cards.value.filter((card) => matchesFilter(card, wanted, context.value));
  const keptIds = () => keptByBoard.get(board.value?.id ?? "") ?? new Set<string>();
  /** Kept, and still not a match, so the card can say why it is shown. */
  const isKept = (card: Card) =>
    !!card.id && keptIds().has(card.id) && !matchesFilter(card, query.value, context.value);
  const shown = computed(() => new Set([...matching(query.value), ...cards.value.filter(isKept)]));

  const set = (next: BoardFilter) => {
    if (!board.value) return;
    keptByBoard.set(board.value.id, new Set());
    filters.set(board.value.id, next);
  };
  const lastFilters = useLastFiltersStore();
  /** The board and filter as they are now, so a later write still names the board that changed. */
  const snapshot = () => {
    const id = board.value?.id;
    if (!id) return undefined;
    return { id, filter: filter.value, on: isOn.value };
  };
  // Leaving a board does not unmount this page, so write the board that was left
  watch(snapshot, (now, before) => {
    if (before?.on && before.id !== now?.id) void lastFilters.remember(before.id, before.filter);
  });
  // Only a filter that stays for a moment, so not every letter of a word being typed or erased
  watchDebounced(
    snapshot,
    (latest) => {
      if (latest?.on) void lastFilters.remember(latest.id, latest.filter);
    },
    { debounce: 400 },
  );
  onBeforeUnmount(() => {
    const latest = snapshot();
    if (latest?.on) void lastFilters.remember(latest.id, latest.filter);
  });

  /** Without the tags that were deleted since it was saved. */
  const current = <T extends BoardFilter>(saved: T): T => ({ ...saved, conditions: withoutMissingTags(saved.conditions, tags.value) });
  const last = computed(() => {
    const saved = lastFilters.filters[board.value?.id ?? ""];
    const found = saved && !isOn.value ? current(saved) : undefined;
    return found && (found.text || found.conditions.length > 0) ? found : undefined;
  });

  const boards = useBoardsStore();
  /** While filters are suggested, "no cards match" would be too early to say. */
  const isSuggesting = ref(false);
  const setConditions = (conditions: FilterCondition[]) => set({ ...filter.value, conditions });

  return {
    filter,
    query,
    isOn,
    isSuggesting,
    tags,
    total: computed(() => cards.value.length),
    shownCount: computed(() => shown.value.size),
    /** The cards of a column to show. Dividers separate nothing while cards are hidden. */
    visible: (column: Card[]) => (isOn.value ? column.filter((card) => shown.value.has(card)) : column),
    /** What a new card takes from the filter. */
    newCardFields: computed(() => inheritedFields(query.value.conditions, tags.value)),
    isKept,
    /** Call this after adding a card, so it stays in view even if it does not match. */
    keep: (card: Card) => {
      if (!board.value || !isOn.value || !card.id || matchesFilter(card, query.value, context.value)) return;
      keptByBoard.set(board.value.id, new Set([...keptIds(), card.id]));
    },
    /** How many cards another filter would show. */
    count: (wanted: FilterQuery) => matching(wanted).length,
    countValue: (field: FilterField, value: string) => countWithValue(cards.value, query.value, field, value, context.value),

    set,
    setText: (text: string) => set({ ...filter.value, text }),
    setConditions,
    toggle: (field: FilterField, value: string, not = false) =>
      setConditions(toggleValue(filter.value.conditions, field, value, not)),
    flip: (field: FilterField, not: boolean) => setConditions(flipCondition(filter.value.conditions, field, not)),
    setMatch: (field: FilterField, match: FilterCondition["match"]) =>
      setConditions(filter.value.conditions.map((c) => (c.field === field && !c.not ? { ...c, match } : c))),
    remove: (condition: FilterCondition) =>
      setConditions(filter.value.conditions.filter((c) => c.field !== condition.field || c.not !== condition.not)),
    clear: () => set(emptyFilter()),

    saved: computed(() => (board.value?.savedFilters ?? []).map(current)),
    save: (name: string) => {
      if (board.value) boards.saveFilter(board.value.id, name, filter.value);
    },
    /** Returns a function that puts the filter back, even after another board is opened. */
    removeSaved: (id: string) => {
      const boardId = board.value?.id;
      const removed = boardId && boards.removeSavedFilter(boardId, id);
      return () => {
        if (removed) boards.restoreSavedFilter(boardId, removed);
      };
    },
    /** The filter this board had before, when none is on. */
    last,
  };
};

export type BoardFilterControls = ReturnType<typeof useBoardFilter>;

/** The board page provides its filter to the columns and cards. */
export const boardFilterKey: InjectionKey<BoardFilterControls> = Symbol("board filter");
