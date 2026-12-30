<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev> -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
<template>
  <div class="field focus-within:border-accent relative flex h-9 w-[350px] max-w-[60vw] items-center gap-2 px-2.5">
    <PhMagnifyingGlass class="text-dim size-4 shrink-0" />
    <input
      ref="input"
      :value="text"
      class="filter-input min-w-0 flex-1 bg-transparent"
      type="text"
      role="combobox"
      autocomplete="off"
      spellcheck="false"
      aria-autocomplete="list"
      aria-controls="filter-suggestions"
      :aria-expanded="isListOpen"
      :aria-activedescendant="isListOpen && active >= 0 ? `filter-suggestion-${active}` : undefined"
      :aria-label="$t('components.kanban.searchBar.placeholder')"
      :placeholder="$t('components.kanban.searchBar.placeholder')"
      @focus="open"
      @click="open"
      @blur="isOpen = false"
      @input="onInput"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="onEnter"
      @keydown.esc.stop.prevent="onEscape"
    >
    <span v-if="filter.isOn.value" class="count" aria-hidden="true">{{ matchCount }}</span>
    <kbd v-else-if="!text" aria-hidden="true">{{ shortcut }}</kbd>
    <button
      v-if="text"
      type="button"
      class="icon-button -mr-1.5 size-7"
      :aria-label="$t('components.kanban.filter.clearText')"
      :title="$t('components.kanban.filter.clearText')"
      @click="clearText"
    >
      <PhX class="size-4" />
    </button>
    <span class="divider" />
    <KanbanFilterMenu />
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>

    <!-- Pressing the mouse here must not take focus from the field, which would close the list -->
    <div v-if="isListOpen" class="menu-panel absolute right-0 top-11 w-full" @mousedown.prevent>
      <div id="filter-suggestions" role="listbox" :aria-label="$t('components.kanban.filter.suggestions')">
        <template v-for="(row, index) in rows" :key="row.key">
          <p v-if="row.heading" class="text-dim px-2.5 pb-1 pt-0.5 text-xs font-semibold" role="presentation">{{ row.heading }}</p>
          <div
            :id="`filter-suggestion-${index}`"
            class="menu-item"
            :data-highlighted="index === active ? '' : undefined"
            role="option"
            :aria-selected="index === active"
            @mousemove="active = index"
            @click="choose(row)"
          >
            <KanbanFilterValueIcon v-if="row.suggestion" :field="row.suggestion.field" :value="row.suggestion.value" :tags="filter.tags.value" />
            <component :is="row.icon" v-else-if="row.icon" />
            <span class="min-w-0 truncate">{{ row.label }}</span>
            <span class="text-dim ml-auto text-[13px] tabular-nums">{{ row.detail }}</span>
          </div>
        </template>
      </div>
      <p v-if="suggested.items.length > 0" class="hints">
        <span><kbd>↑</kbd> <kbd>↓</kbd> {{ $t("components.kanban.filter.hintMove") }}</span>
        <span><kbd>↵</kbd> {{ $t("components.kanban.filter.hintAdd") }}</span>
        <span><kbd>-</kbd> {{ $t("components.kanban.filter.hintExclude") }}</span>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { boardFilterKey } from "@/composables/useBoardFilter";
import { FILTER_FIELDS, searchTerms, toggleValue, type BoardFilter } from "@/utils/cardFilter";
import { absorbTypedFilters, acceptSuggestion, isTypingValue, suggestFilters, type FilterSuggestion } from "@/utils/filterQuery";
import { isMac } from "@/utils/platform";
import { PhArrowCounterClockwise, PhBookmarksSimple, PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";

interface Row {
  key: string;
  label: string;
  detail: string | number;
  /** Shown above the row, when it is the first of its kind. */
  heading?: string;
  suggestion?: FilterSuggestion;
  icon?: Component;
  run: () => void;
}

const { t } = useI18n();
const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);
const { openModals } = useModalStack();

const input = ref<HTMLInputElement | null>(null);
const mac = isMac();
const shortcut = mac ? "⌘F" : "Ctrl F";
const text = computed(() => filter.filter.value.text);

const matchCount = computed(() =>
  t("components.kanban.filter.count", { shown: filter.shownCount.value, total: filter.total.value })
);
// Read out once typing pauses, not on every key
const announcement = refDebounced(
  computed(() => (filter.isOn.value ? t("components.kanban.filter.announcement", { count: matchCount.value }) : "")),
  600
);

/* Suggestions */

const isOpen = ref(false);
const active = ref(-1);
const vocabulary = computed(() => ({ tags: filter.tags.value, nameOf: names.valueName }));
const suggested = computed(() => suggestFilters(text.value, filter.filter.value.conditions, vocabulary.value));

/** How many cards the suggestion would leave. */
const countAfter = ({ field, value, not, start }: FilterSuggestion) =>
  filter.count({
    terms: searchTerms(text.value.slice(0, start)),
    conditions: toggleValue(filter.query.value.conditions, field, value, not),
  });

const countOf = ({ text: words, conditions }: BoardFilter) => filter.count({ terms: searchTerms(words), conditions });

const rows = computed((): Row[] => {
  if (!isOpen.value) return [];
  if (!text.value.trim()) {
    const use = (next: BoardFilter) => () => {
      filter.set({ text: next.text, conditions: next.conditions });
      isOpen.value = false;
    };
    const last = filter.last.value;
    const again: Row[] = last ? [{ key: "last", icon: PhArrowCounterClockwise, label: t("components.kanban.filter.useLast"), detail: countOf(last), run: use(last) }] : [];
    const saved = filter.saved.value.map((next, index): Row => ({
      key: next.id,
      icon: PhBookmarksSimple,
      heading: index === 0 ? t("components.kanban.filter.saved") : undefined,
      label: next.name,
      detail: countOf(next),
      run: use(next),
    }));
    const fields = FILTER_FIELDS.map((field, index): Row => ({
      key: field,
      heading: index === 0 ? t("components.kanban.filter.filterBy") : undefined,
      label: names.fieldName(field),
      detail: `${field}:`,
      run: () => setText(`${field}:`),
    }));
    return [...again, ...saved, ...fields];
  }
  return suggested.value.items.map((suggestion, index) => ({
    key: `${suggestion.field}-${suggestion.value}`,
    heading: index > 0 ? undefined : t(`components.kanban.filter.${isTypingValue(text.value) ? "chooseValue" : "didYouMean"}`),
    label: names.sentence({ field: suggestion.field, not: suggestion.not, values: [suggestion.value], match: "any" }),
    detail: countAfter(suggestion),
    suggestion,
    run: () => {
      filter.set(acceptSuggestion(filter.filter.value, suggestion));
      isOpen.value = false;
    },
  }));
});
const isListOpen = computed(() => rows.value.length > 0);
watchEffect(() => {
  filter.isSuggesting.value = isListOpen.value;
});

const open = () => {
  if (isOpen.value) return;
  isOpen.value = true;
  active.value = -1;
};

const setText = (next: string) => {
  filter.set(absorbTypedFilters({ ...filter.filter.value, text: next }, vocabulary.value));
  isOpen.value = true;
  // Only a filter named in full is ready for Enter, so searching for a word stays the default
  active.value = suggested.value.exact;
};

const onInput = (event: Event) => {
  const element = event.target as HTMLInputElement;
  setText(element.value);
  // The field keeps what was typed when the text it is bound to did not change
  element.value = text.value;
};

const move = (step: number) => {
  open();
  const { length } = rows.value;
  if (length > 0) active.value = active.value === -1 && step < 0 ? length - 1 : (active.value + step + length) % length;
};

const choose = (row: Row) => {
  row.run();
  input.value?.focus();
};

const onEnter = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  const row = rows.value[active.value];
  if (row) choose(row);
  else isOpen.value = false;
};

const clearText = () => {
  filter.setText("");
  input.value?.focus();
};

const onEscape = () => {
  if (isListOpen.value) isOpen.value = false;
  else if (text.value) filter.setText("");
  else input.value?.blur();
};

defineExpose({ focus: () => input.value?.focus() });

useEventListener(document, "keydown", (e: KeyboardEvent) => {
  const modifier = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!modifier || e.altKey || e.shiftKey || e.key.toLowerCase() !== "f") return;
  // Never the webview's own search, which would cover the board
  e.preventDefault();
  // Not behind a dialog, or behind an open menu, which blocks the rest of the window
  if (openModals.value.length > 0 || document.querySelector("[role=menu]")) return;
  input.value?.focus();
  input.value?.select();
});
</script>

<style scoped>
.filter-input:focus-visible {
  outline: none;
}

.filter-input::placeholder {
  color: var(--text-dim);
}

.divider {
  width: 1px;
  height: 18px;
  background-color: var(--border);
}

.hints {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 6px 4px 0;
  padding: 8px 6px 3px;
  border-top: 1px solid var(--border);
  color: var(--text-dim);
  font-size: 12px;
}

.count {
  color: var(--text-mid);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
