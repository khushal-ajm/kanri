<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00 -->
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
<ContextMenuSub>
  <ContextMenuSubTrigger
    :class="contextMenuItemClass"
    value="Move to"
  >
    <PhArrowRight />
    <span class="flex-1">{{ $t("general.moveTo") }}</span>
    <PhCaretRight />
  </ContextMenuSubTrigger>
  <ContextMenuSubContent
    :class="contextMenuClass"
    :side-offset="6"
    :align-offset="-5"
  >
    <ContextMenuSub v-for="board in mappedBoards" :key="board.id">
      <ContextMenuSubTrigger
        :class="contextMenuItemClass"
      >
        <div class="max-w-64 flex-1 truncate">
          {{ board.title }}
          {{ board.isCurrent ? $t('components.kanban.card.currentPlace') : '' }}
        </div>
        <PhCaretRight />
      </ContextMenuSubTrigger>
      <ContextMenuPortal to=".default-layout">
        <ContextMenuSubContent
          :class="contextMenuClass"
          :side-offset="6"
          :align-offset="-5"
        >
          <ContextMenuItem
            v-for="column in mappedColumns[board.id]"
            :key="column.id"
            :disabled="column.isCurrent"
            :class="contextMenuItemClass"
            @select="handleMoveCard(board.id, column.id)"
          >
            <div class="max-w-64 truncate">
                {{ column.title }}
                {{ column.isCurrent ? $t('components.kanban.card.currentPlace') : '' }}
            </div>
          </ContextMenuItem>
        </ContextMenuSubContent>
      </ContextMenuPortal>
    </ContextMenuSub>
  </ContextMenuSubContent>
</ContextMenuSub>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";
import { PhArrowRight, PhCaretRight } from "@phosphor-icons/vue";

import {
  ContextMenuItem,
  ContextMenuPortal,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "radix-vue";

import {
    useContextMenuClasses
} from "@/composables/useContextMenuClasses";

const props = defineProps<{
  card: Card;
}>();

const { contextMenuClass, contextMenuItemClass } = useContextMenuClasses();

const route = useRoute();
const currentBoardId = route.params.id as string;

const columnId = inject<string>('columnId')!;

const boardsStore = useBoardsStore();
const { boards } = storeToRefs(boardsStore);

const handleMoveCard = (targetBoardId: string, targetColumnId: string) => {
    if (props.card.id === undefined) return;
    boardsStore.moveCard(currentBoardId, targetBoardId, columnId, targetColumnId, props.card.id);
}

const mappedBoards = computed(() => {
  return boards.value.map((board) => ({
    id: board.id,
    title: board.title,
    isCurrent: board.id === currentBoardId,
  }));
});

const mappedColumns = computed(() => {
  const result = {} as Record<
    string,
    Array<{ id: string; title: string; isCurrent?: boolean }>
  >;
  for (const board of boards.value) {
    result[board.id] = board.columns.map((col) => ({
      id: col.id,
      title: col.title,
      isCurrent: col.id === columnId && board.id === currentBoardId,
    }));
  }
  return result;
});
</script>
