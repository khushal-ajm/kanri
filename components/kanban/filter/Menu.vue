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
  <KanbanFilterPopover align="end" :label="$t('components.kanban.filter.all')">
    <template #trigger>
      <button
        type="button"
        class="funnel"
        :class="{ 'is-on': count > 0 }"
        :aria-label="count > 0 ? $t('components.kanban.filter.allCount', count) : $t('components.kanban.filter.all')"
        :title="$t('components.kanban.filter.all')"
      >
        <PhFunnel class="size-4" /><span v-if="count > 0" aria-hidden="true">{{ count }}</span>
      </button>
    </template>
    <section v-if="filter.saved.value.length > 0" class="saved" :aria-label="$t('components.kanban.filter.saved')">
      <h2 class="text-dim px-2.5 pb-1 pt-0.5 text-xs font-semibold">{{ $t("components.kanban.filter.saved") }}</h2>
      <div class="flex max-w-[690px] flex-wrap gap-1.5 px-1.5">
        <span v-for="saved in filter.saved.value" :key="saved.id" class="saved-filter">
          <button type="button" class="truncate pl-2.5 pr-1.5" @click="filter.set({ text: saved.text, conditions: saved.conditions })">{{ saved.name }}</button>
          <button
            type="button"
            class="grid w-7 shrink-0 place-items-center"
            :aria-label="$t('components.kanban.filter.removeSaved', { name: saved.name })"
            :title="$t('components.kanban.filter.removeSaved', { name: saved.name })"
            @click="removeSaved(saved)"
          >
            <PhTrash class="size-3.5" />
          </button>
        </span>
      </div>
    </section>
    <div class="grid w-[690px] max-w-[calc(100vw-40px)] grid-cols-3 gap-x-2.5">
      <div class="flex min-w-0 flex-col gap-1.5"><KanbanFilterValues field="type" /><KanbanFilterValues field="priority" /></div>
      <div class="flex min-w-0 flex-col gap-1.5"><KanbanFilterValues field="due" /><KanbanFilterValues field="has" /></div>
      <KanbanFilterValues field="tag" />
    </div>
    <p class="text-dim mt-1.5 border-t px-2.5 pb-1 pt-2 text-xs">{{ $t("components.kanban.filter.rules") }}</p>
  </KanbanFilterPopover>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import type { SavedFilter } from "@/types/kanban-types";
import { PhFunnel, PhTrash } from "@phosphor-icons/vue";

const { t } = useI18n();
const { show: showMessage } = useToast();
const filter = inject(boardFilterKey)!;
const count = computed(() => filter.filter.value.conditions.length);

const removeSaved = ({ id, name }: SavedFilter) => {
  const restore = filter.removeSaved(id);
  showMessage(t("components.kanban.filter.savedRemoved", { name }), { label: t("components.toast.undo"), run: restore });
};
</script>

<style scoped>
.funnel {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  margin-right: -5px;
  padding: 0 6px;
  border-radius: 6px;
  color: var(--text-mid);
  font-size: 13px;
  font-weight: 550;
}

.funnel:hover {
  background-color: var(--menu-hover);
}

.funnel.is-on {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}

.saved {
  margin-bottom: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}

.saved-filter {
  display: inline-flex;
  max-width: 240px;
  height: 30px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 13px;
}

.saved-filter button:hover {
  background-color: var(--menu-hover);
}

p {
  border-color: var(--border);
}
</style>
