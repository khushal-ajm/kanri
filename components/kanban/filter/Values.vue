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
  <fieldset class="min-w-0">
    <div class="flex min-h-7 items-center justify-between gap-2 pl-2.5">
      <legend class="text-dim float-left text-xs font-semibold">{{ names.fieldName(field) }}</legend>
      <span v-if="included && !condition?.not && (included.values.length > 1 || included.match === 'all') && canHaveSeveral(field)" class="segments">
        <button
          v-for="match in (['any', 'all'] as const)"
          :key="match"
          type="button"
          :aria-pressed="included.match === match"
          :title="$t(`components.kanban.filter.match.${match}Hint`)"
          @click="filter.setMatch(field, match)"
        >
          {{ $t(`components.kanban.filter.match.${match}`) }}
        </button>
      </span>
    </div>
    <input
      v-if="field === 'tag' && filter.tags.value.length > 8"
      v-model="search"
      type="text"
      class="field mb-1 h-8 w-full px-2.5"
      :aria-label="$t('components.kanban.filter.findTag')"
      :placeholder="$t('components.kanban.filter.findTag')"
    >
    <div class="custom-scrollbar max-h-80 overflow-y-auto">
      <div v-for="value in values" :key="value" class="value" :class="{ 'is-excluded': !condition && isSelected(conditions, field, value, true) }">
        <label>
          <input
            type="checkbox"
            class="checkbox"
            :checked="isSelected(conditions, field, value, condition?.not)"
            @change="filter.toggle(field, value, condition?.not)"
          >
          <KanbanFilterValueIcon v-if="value !== NONE || field === 'due'" :field="field" :value="value" :tags="filter.tags.value" />
          <span class="name min-w-0 flex-1 truncate">{{ names.valueName(field, value) }}</span>
          <span class="text-dim text-[13px] tabular-nums">{{ filter.countValue(field, value) }}</span>
        </label>
        <button
          v-if="!condition"
          type="button"
          class="exclude"
          :aria-pressed="isSelected(conditions, field, value, true)"
          :aria-label="$t('components.kanban.filter.exclude', { value: names.valueName(field, value) })"
          :title="$t('components.kanban.filter.exclude', { value: names.valueName(field, value) })"
          @click="filter.toggle(field, value, true)"
        >
          <PhProhibit class="size-[15px]" />
        </button>
      </div>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import { canHaveSeveral, fieldValues, isSelected, NONE, type FilterCondition, type FilterField } from "@/utils/cardFilter";
import { findMatch } from "@/utils/quickSearch";
import { PhProhibit } from "@phosphor-icons/vue";

const props = defineProps<{
  field: FilterField;
  /** The chip being changed. Without it, values can be both included and excluded here. */
  condition?: FilterCondition;
}>();

const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);

const search = ref("");
const conditions = computed(() => filter.filter.value.conditions);
const included = computed(() => conditions.value.find((c) => c.field === props.field && !c.not));
const values = computed(() =>
  fieldValues(props.field, filter.tags.value).filter(
    (value) => !search.value.trim() || findMatch(names.valueName(props.field, value), search.value)
  )
);
</script>

<style scoped>
.value {
  display: flex;
  align-items: center;
  border-radius: 7px;
}

.value:hover,
.value:focus-within {
  background-color: var(--menu-hover);
}

.value label {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 9px;
  min-width: 0;
  min-height: 32px;
  padding: 3px 0 3px 10px;
  cursor: pointer;
}

.is-excluded .name {
  color: var(--danger);
  text-decoration: line-through;
}

.exclude {
  display: grid;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  margin: 0 3px;
  border-radius: 6px;
  color: var(--text-dim);
  opacity: 0;
  place-items: center;
}

.value:hover .exclude,
.value:focus-within .exclude,
.exclude[aria-pressed="true"] {
  opacity: 1;
}

.exclude[aria-pressed="true"] {
  color: var(--danger);
}

.exclude:hover {
  background-color: var(--border);
}
</style>
