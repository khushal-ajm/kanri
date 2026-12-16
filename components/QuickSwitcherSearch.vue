<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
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
  <label class="search">
    <PhMagnifyingGlass class="text-dim size-5 shrink-0" />
    <input
      v-model="search"
      data-autofocus
      class="min-w-0 flex-1 bg-transparent text-lg"
      role="combobox"
      aria-autocomplete="list"
      aria-controls="quick-switcher-results"
      :aria-activedescendant="results[active] ? optionId(active) : undefined"
      :aria-expanded="results.length > 0"
      :aria-label="$t('components.quickSwitcher.placeholder')"
      :placeholder="$t('components.quickSwitcher.placeholder')"
      spellcheck="false"
      type="text"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter.prevent="!$event.isComposing && results[active] && $emit('choose', results[active]!.run)"
    >
  </label>

  <!-- Pressing the mouse here must not take focus from the field -->
  <div
    id="quick-switcher-results"
    class="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-2 pt-1"
    role="listbox"
    :aria-label="$t('components.quickSwitcher.title')"
    @mousedown.prevent
  >
    <div v-for="group in groups" :key="group.name" role="group" :aria-label="group.name">
      <div class="heading" aria-hidden="true">{{ group.name }}</div>
      <div
        v-for="(result, index) in group.results"
        :id="optionId(group.start + index)"
        :key="result.id"
        class="result"
        :class="{ 'is-active': group.start + index === active }"
        role="option"
        :aria-selected="group.start + index === active"
        @mousemove="active = group.start + index"
        @click="$emit('choose', result.run)"
      >
        <component :is="result.icon" class="icon size-[17px] shrink-0" />
        <span class="min-w-0 flex-1 truncate font-medium">
          <template v-if="result.match">{{ result.name.slice(0, result.match.start) }}<mark>{{ result.name.slice(result.match.start, result.match.end) }}</mark>{{ result.name.slice(result.match.end) }}</template>
          <template v-else>{{ result.name }}</template>
        </span>
        <span v-if="result.detail" class="detail">{{ result.detail }}</span>
        <PhArrowElbowDownLeft v-if="group.start + index === active" class="size-4 shrink-0" />
      </div>
    </div>
  </div>
  <p v-if="results.length === 0" class="text-dim px-5 pb-5 pt-1" role="status">
    {{ $t("components.quickSwitcher.noResults", { search: search.trim() }) }}
  </p>

  <div class="keys" aria-hidden="true">
    <span><kbd>↑</kbd> <kbd>↓</kbd> {{ $t("components.quickSwitcher.move") }}</span>
    <span><kbd>↵</kbd> {{ $t("components.quickSwitcher.open") }}</span>
    <span><kbd>Esc</kbd> {{ $t("general.closeAction") }}</span>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import type { Board } from "@/types/kanban-types";
import { commands } from "@/composables/useCommands";
import { quickSearch, type Match } from "@/utils/quickSearch";
import { PhArrowElbowDownLeft, PhKanban, PhMagnifyingGlass, PhTextAlignLeft } from "@phosphor-icons/vue";

interface Result {
  id: string;
  name: string;
  icon: Component;
  run: () => void;
  detail?: string;
  match?: Match;
}

defineEmits<{ choose: [run: () => void] }>();

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { boards, pins, recentBoards } = storeToRefs(useBoardsStore());

const currentBoardId = route.path.startsWith("/kanban/") ? String(route.params.id) : "";

const search = ref("");

const boardResult = (board: Board): Result => ({
  id: `board-${board.id}`,
  name: board.title,
  icon: PhKanban,
  run: () => router.push(`/kanban/${board.id}`),
});

const suggestedBoards = computed(() =>
  [...pins.value.map((pin) => boards.value.find((board) => board.id === pin.id)), ...recentBoards.value]
    .filter((board): board is Board => !!board && board.id !== currentBoardId)
    .map(boardResult)
);

// Cards of the open board come first
const cardResults = computed<Result[]>(() =>
  boards.value
    .toSorted((a, b) => Number(b.id === currentBoardId) - Number(a.id === currentBoardId))
    .flatMap((board) =>
      board.columns
        .flatMap((column) => column.cards)
        .filter((card) => card.id && card.name !== "---")
        .map((card) => ({
          id: `card-${board.id}-${card.id}`,
          name: card.name,
          icon: PhTextAlignLeft,
          detail: board.title,
          run: () => router.push({ path: `/kanban/${board.id}`, query: { card: card.id } }),
        }))
    )
);

const groups = computed(() => {
  const text = search.value.trim();
  const found: [string, Result[]][] = text
    ? [
        ["boards", quickSearch(boards.value.map(boardResult), text)],
        ["cards", quickSearch(cardResults.value, text)],
        ["actions", quickSearch<Result>(commands.value, text)],
      ]
    : [
        ["boards", suggestedBoards.value],
        ["actions", commands.value],
      ];

  let start = 0;
  return found
    .filter(([, results]) => results.length > 0)
    .map(([key, results]) => {
      const group = { name: t(`components.quickSwitcher.${key}`), results, start };
      start += results.length;
      return group;
    });
});

const results = computed(() => groups.value.flatMap((group) => group.results));

const active = ref(0);
watch(search, () => (active.value = 0));

const optionId = (index: number) => `quick-switcher-option-${index}`;

const move = async (step: number) => {
  const count = results.value.length;
  if (count === 0) return;
  active.value = (active.value + step + count) % count;
  await nextTick();
  document.getElementById(optionId(active.value))?.scrollIntoView({ block: "nearest" });
};
</script>

<style scoped>
.search {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 13px;
  height: 60px;
  padding: 0 20px;
  border-bottom: 1px solid var(--border);
}

.search input:focus-visible {
  outline: none;
}

.search input::placeholder {
  color: var(--text-dim);
}

.heading {
  padding: 10px 12px 4px;
  color: var(--text-dim);
  font-size: 12.5px;
  font-weight: 600;
}

.result {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 42px;
  padding: 0 12px;
  border-radius: 9px;
  cursor: pointer;
  /* Keeps the group's heading in view when moving up to its first result */
  scroll-margin-top: 36px;
}

.result .icon,
.detail {
  color: var(--text-dim);
}

.detail {
  max-width: 40%;
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result mark {
  background: transparent;
  color: var(--accent-ink);
  font-weight: 700;
}

.result.is-active {
  background-color: var(--accent-soft);
}

.result.is-active .icon,
.result.is-active .detail,
.result.is-active > svg {
  color: var(--accent-ink);
}

.keys {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  gap: 18px;
  padding: 11px 20px;
  border-top: 1px solid var(--border);
  color: var(--text-dim);
  font-size: 13px;
}
</style>
