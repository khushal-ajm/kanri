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
  <article class="tile">
    <NuxtLink :to="`/kanban/${board.id}`" class="block" :aria-label="board.title">
      <HomeBoardPreview :board="board" />
      <div class="py-3 pl-4 pr-[52px]">
        <h2 class="flex items-center gap-1.5 text-[15px] font-semibold leading-[22px]">
          <span class="truncate" :title="board.title">{{ board.title }}</span>
          <PhPushPin
            v-if="pinned"
            class="text-accent-ink size-[15px] shrink-0"
            role="img"
            :aria-label="$t('components.sidebar.pinned')"
          />
        </h2>
        <p class="text-dim truncate text-[13px] leading-5">{{ summary }}</p>
      </div>
    </NuxtLink>

    <div class="absolute bottom-4 right-2.5">
      <Dropdown align="end">
        <template #trigger>
          <button
            type="button"
            class="icon-button text-dim size-8"
            :aria-label="$t('pages.index.boardOptions', { boardName: board.title })"
          >
            <PhDotsThree weight="bold" class="size-[18px]" />
          </button>
        </template>
        <template #content>
          <DropdownMenuItem class="menu-item" @select="$emit('rename')">
            <PhPencilSimple />{{ $t("general.renameAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="$emit('togglePin')">
            <PhPushPin />
            {{ pinned ? $t("pages.kanban.unpinBoardAction") : $t("pages.kanban.pinBoardAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="$emit('duplicate')">
            <PhCopy />{{ $t("general.duplicateAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="$emit('export')">
            <PhExport />{{ $t("general.exportAction") }}
          </DropdownMenuItem>
          <div class="menu-separator" />
          <DropdownMenuItem class="menu-item is-danger" @select="$emit('delete')">
            <PhTrash />{{ $t("pages.kanban.deleteBoardAction") }}
          </DropdownMenuItem>
        </template>
      </Dropdown>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { Board } from "@/types/kanban-types";
import { countCards } from "@/utils/boardList";
import { formatPastDay } from "@/utils/dueDate";
import { PhCopy, PhDotsThree, PhExport, PhPencilSimple, PhPushPin, PhTrash } from "@phosphor-icons/vue";
import { DropdownMenuItem } from "radix-vue";

const props = defineProps<{ board: Board; pinned: boolean }>();

defineEmits<{ rename: []; togglePin: []; duplicate: []; export: []; delete: [] }>();

const { t, locale } = useI18n();

const summary = computed(() => {
  const { columns, lastEdited } = props.board;
  const parts = [
    t("pages.index.columnCount", columns.length),
    t("pages.index.cardCount", countCards(props.board)),
  ];
  if (lastEdited) parts.push(t("pages.index.edited", { date: formatPastDay(lastEdited, locale.value) }));
  return parts.join(", ");
});
</script>

<style scoped>
.tile {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  background-color: var(--surface-card);
  box-shadow: 0 0 0 1px var(--border);
  transition: box-shadow var(--motion-fast);
}

.tile:hover,
.tile:has(a:focus-visible) {
  box-shadow: 0 0 0 2px var(--accent);
}

.tile a:focus-visible {
  outline: none;
}

.text-accent-ink {
  color: var(--accent-ink);
}
</style>
