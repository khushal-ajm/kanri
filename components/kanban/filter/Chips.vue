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
  <div v-if="conditions.length > 0" class="relative z-10 flex shrink-0 flex-wrap items-center gap-1.5 px-6 pb-2.5" role="group" :aria-label="$t('components.kanban.filter.active')">
    <span v-for="(condition, index) in conditions" :key="keyOf(condition)" class="filter-chip">
      <KanbanFilterPopover
        :label="names.sentence(condition)"
        :open="openChip === keyOf(condition)"
        @update:open="(open: boolean) => (openChip = open ? keyOf(condition) : null)"
      >
        <template #trigger>
          <button type="button" class="edit" :title="$t('components.kanban.filter.change')">
            <i18n-t :keypath="names.describe(condition).message" tag="span" scope="global" class="truncate">
              <template #field>{{ names.describe(condition).field }}</template>
              <template #values><strong>{{ names.describe(condition).values }}</strong></template>
            </i18n-t>
          </button>
        </template>
        <div class="w-[270px]">
          <div class="segments mb-1.5 ml-2">
            <button
              v-for="not in [false, true]"
              :key="String(not)"
              type="button"
              :aria-pressed="condition.not === not"
              @click="condition.not !== not && flip(condition)"
            >
              {{ $t(`components.kanban.filter.operator.${condition.field === "has" ? (not ? "hasNo" : "has") : not ? "isNot" : "is"}`) }}
            </button>
          </div>
          <KanbanFilterValues :field="condition.field" :condition="condition" />
        </div>
      </KanbanFilterPopover>
      <button
        type="button"
        class="remove"
        :aria-label="$t('components.kanban.filter.remove', { condition: names.sentence(condition) })"
        @click="remove(index)"
      >
        <PhX class="size-[13px]" />
      </button>
    </span>
    <form v-if="isNaming" class="ml-auto flex gap-1.5" @submit.prevent="save" @keydown.esc.stop.prevent="stopNaming">
      <input
        v-model="name"
        v-focus
        class="field h-[30px] w-44 px-2.5 text-[13px]"
        type="text"
        maxlength="100"
        :aria-label="$t('components.kanban.filter.saveName')"
        :placeholder="$t('components.kanban.filter.saveName')"
      >
      <button type="submit" class="primary-button h-[30px] px-2.5 text-[13px]">{{ $t("general.saveAction") }}</button>
      <button type="button" class="quiet-button h-[30px] px-2.5 text-[13px]" @click="stopNaming">{{ $t("general.cancelAction") }}</button>
    </form>
    <button v-else ref="saveButton" type="button" class="quiet-button ml-auto flex h-[30px] items-center gap-1.5 px-2.5 text-[13px] font-medium" @click="isNaming = true">
      <PhBookmarksSimple class="size-[15px]" />{{ $t("components.kanban.filter.save") }}
    </button>
    <button type="button" class="quiet-button h-[30px] px-2.5 text-[13px] font-medium" @click="clearAll">
      {{ $t("components.kanban.filter.clearAll") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import type { FilterCondition } from "@/utils/cardFilter";
import { PhBookmarksSimple, PhX } from "@phosphor-icons/vue";

const emit = defineEmits<{ focusField: [] }>();

const { t } = useI18n();
const { show: showMessage } = useToast();
const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);
const conditions = computed(() => filter.filter.value.conditions);

const keyOf = ({ field, not }: Pick<FilterCondition, "field" | "not">) => `${field}-${not}`;
const openChip = ref<string | null>(null);

// The flipped condition is another chip, which stays open in its place
const flip = ({ field, not }: FilterCondition) => {
  filter.flip(field, not);
  openChip.value = keyOf({ field, not: !not });
};

// The button that was pressed is gone, so the keyboard moves on to the nearest one
const remove = async (index: number) => {
  filter.remove(conditions.value[index]!);
  await nextTick();
  const buttons = document.querySelectorAll<HTMLElement>(".filter-chip .remove");
  const next = buttons[index] ?? buttons[index - 1];
  if (next) next.focus();
  else emit("focusField");
};

/* Saving */

const isNaming = ref(false);
const name = ref("");
const saveButton = ref<HTMLElement | null>(null);

const stopNaming = async () => {
  isNaming.value = false;
  name.value = "";
  await nextTick();
  saveButton.value?.focus();
};

const save = () => {
  if (!name.value.trim()) return;
  filter.save(name.value);
  showMessage(t("components.kanban.filter.savedAs", { name: name.value.trim() }));
  void stopNaming();
};

const clearAll = () => {
  const { set, filter: current } = filter;
  const before = current.value;
  filter.clear();
  emit("focusField");
  showMessage(t("components.kanban.filter.cleared"), { label: t("components.toast.undo"), run: () => set(before) });
};
</script>

<style scoped>
.filter-chip {
  display: inline-flex;
  max-width: 420px;
  height: 30px;
  border-radius: 8px;
  background-color: var(--accent-soft);
  color: var(--accent-ink);
  font-size: 13px;
}

.edit {
  min-width: 0;
  padding: 0 6px 0 10px;
  border-radius: 8px 0 0 8px;
}

.remove {
  display: grid;
  flex-shrink: 0;
  width: 27px;
  border-radius: 0 8px 8px 0;
  place-items: center;
}

.edit:hover,
.remove:hover {
  background-color: color-mix(in srgb, var(--accent-ink) 14%, transparent);
}

.edit > span {
  display: block;
}

strong {
  font-weight: 650;
}
</style>
