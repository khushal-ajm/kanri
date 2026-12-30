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
  <section class="no-matches pointer-events-auto" aria-labelledby="no-matches-title">
    <h2 id="no-matches-title" class="mb-1 text-base font-semibold">{{ $t("components.kanban.filter.noMatches") }}</h2>
    <p class="text-dim-2 mb-3">
      {{ ways.length > 0 ? $t("components.kanban.filter.noMatchesRemove") : $t("components.kanban.filter.noMatchesClear", { count: filter.total.value }) }}
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <button v-for="way in ways" :key="way.label" type="button" class="outline-button h-8 max-w-full px-3 text-[13px]" @click="way.run">
        <PhX class="size-[13px] shrink-0" />
        <span class="truncate">{{ way.label }}</span>
        <span class="text-dim shrink-0 font-normal">{{ $t("components.kanban.filter.cards", way.count) }}</span>
      </button>
      <button type="button" class="quiet-button h-8 px-3 font-medium" @click="filter.clear()">
        {{ $t("components.kanban.filter.clearAll") }}
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import { PhX } from "@phosphor-icons/vue";

const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);

/** The single parts to remove that bring cards back, the best first. */
const ways = computed(() => {
  const { terms, conditions } = filter.query.value;
  // With one part, removing it is the same as clearing everything
  if (conditions.length + (terms.length > 0 ? 1 : 0) < 2) return [];
  const all = conditions.map((condition) => ({
    label: names.sentence(condition),
    count: filter.count({ terms, conditions: conditions.filter((c) => c.field !== condition.field || c.not !== condition.not) }),
    run: () => filter.remove(condition),
  }));
  if (terms.length > 0) {
    all.push({ label: `“${filter.filter.value.text.trim()}”`, count: filter.count({ terms: [], conditions }), run: () => filter.setText("") });
  }
  return all.filter((way) => way.count > 0).sort((a, b) => b.count - a.count);
});
</script>

<style scoped>
.no-matches {
  position: sticky;
  left: 24px;
  width: 520px;
  max-width: calc(100vw - 48px);
  margin-top: 16px;
  padding: 18px 20px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background-color: var(--surface-card);
}
</style>
