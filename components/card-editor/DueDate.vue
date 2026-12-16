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
  <div class="flex items-center gap-1">
    <button
      type="button"
      class="field flex h-[38px] min-w-0 flex-1 items-center gap-2.5 px-3 text-left"
      :aria-expanded="pickerOpen"
      :aria-label="dueDate ? $t('modals.editCard.dueDateValue', { date: label }) : undefined"
      @click="pickerOpen = !pickerOpen"
    >
      <PhCalendarBlank class="text-dim size-4 shrink-0" />
      <span class="flex-1 truncate" :class="{ 'text-dim': !dueDate }">{{ label }}</span>
      <PhCaretDown class="text-dim size-3.5 shrink-0" />
    </button>
    <button
      v-if="dueDate"
      type="button"
      class="icon-button size-[38px]"
      :aria-label="$t('modals.editCard.dateRemove')"
      :title="$t('modals.editCard.dateRemove')"
      @click="remove"
    >
      <PhX class="size-4" />
    </button>
  </div>

  <div v-if="pickerOpen" class="date-picker">
    <VDatePicker
      :model-value="dueDate ? new Date(dueDate) : null"
      mode="dateTime"
      is24hr
      expanded
      :is-required="!!dueDate"
      @update:model-value="setDate"
    />
  </div>

  <template v-if="dueDate">
    <label class="option">
      <input
        type="checkbox"
        class="checkbox"
        :checked="isCompleted"
        @change="$emit('update', dueDate, isRelative, !isCompleted)"
      >
      {{ $t("modals.editCard.markComplete") }}
    </label>
    <label class="option">
      <input
        type="checkbox"
        class="checkbox"
        :checked="isRelative"
        @change="$emit('update', dueDate, !isRelative, isCompleted)"
      >
      {{ $t("modals.editCard.countdown") }}
    </label>
  </template>
</template>

<script setup lang="ts">
import { PhCalendarBlank, PhCaretDown, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  dueDate: Date | string | null;
  isRelative: boolean;
  isCompleted: boolean;
}>();

const emit = defineEmits<{
  update: [dueDate: Date | string | null, isRelative: boolean, isCompleted: boolean];
}>();

const { t, locale } = useI18n();
const settings = useSettingsStore();

const pickerOpen = ref(false);

const label = computed(() =>
  props.dueDate
    ? new Date(props.dueDate).toLocaleDateString(locale.value.replace("_", "-"), {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : t("modals.editCard.dateSet")
);

const setDate = (date: Date | null) => {
  if (!date) return;
  // A date set for the first time follows the setting for new dates
  const isRelative = props.dueDate ? props.isRelative : settings.defaultRelativeDueDatesEnabled;
  emit("update", date, isRelative, props.isCompleted);
};

const remove = () => {
  pickerOpen.value = false;
  emit("update", null, props.isRelative, false);
};
</script>

<style scoped>
.option {
  display: flex;
  align-items: center;
  gap: 9px;
  align-self: flex-start;
  min-height: 26px;
  color: var(--text-mid);
  font-size: 13.5px;
  cursor: pointer;
}

.date-picker :deep(.vc-container) {
  --vc-font-family: inherit;
  --vc-rounded-lg: 10px;
  --vc-color: var(--text);
  --vc-bg: var(--surface-card);
  --vc-border: var(--border);
  --vc-focus-ring: 0 0 0 2px var(--accent);
  --vc-header-arrow-color: var(--text-mid);
  --vc-header-arrow-hover-bg: var(--menu-hover);
  --vc-header-title-color: var(--text);
  --vc-weekday-color: var(--text-dim);
  --vc-nav-hover-bg: var(--menu-hover);
  --vc-nav-title-color: var(--text);
  --vc-nav-item-active-color: var(--on-accent);
  --vc-nav-item-active-bg: var(--accent);
  --vc-nav-item-current-color: var(--accent-ink);
  --vc-popover-content-color: var(--text);
  --vc-popover-content-bg: var(--surface-card);
  --vc-popover-content-border: var(--border);
  --vc-time-picker-border: var(--border);
  --vc-time-weekday-color: var(--text-dim);
  --vc-time-month-color: var(--text);
  --vc-time-day-color: var(--text);
  --vc-time-year-color: var(--text-dim);
  --vc-time-select-group-bg: var(--bg-primary);
  --vc-time-select-group-border: var(--border);
  --vc-time-select-group-icon-color: var(--text-dim);
  --vc-select-color: var(--text);
  --vc-select-bg: var(--bg-primary);
  --vc-select-hover-bg: var(--menu-hover);
  --vc-day-content-hover-bg: var(--menu-hover);
  --vc-accent-50: var(--accent-soft);
  --vc-accent-100: var(--accent-soft);
  --vc-accent-600: var(--accent);
}

.date-picker :deep(.vc-container .vc-attr) {
  --vc-content-color: var(--accent-ink);
  --vc-highlight-solid-bg: var(--accent);
  --vc-highlight-solid-content-color: var(--on-accent);
}
</style>
