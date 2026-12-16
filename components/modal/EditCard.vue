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
  <Modal
    :open="open"
    :label="$t('modals.editCard.title')"
    :blur-background="false"
    panel-class="card-editor"
    @closeModal="$emit('closeModal')"
  >
    <template #content>
      <template v-if="card">
        <button
          type="button"
          class="icon-button absolute right-[18px] top-5 size-9"
          :aria-label="$t('general.closeAction')"
          @click="close"
        >
          <PhX class="size-5" />
        </button>

        <div class="flex min-w-0 flex-[1_1_555px] flex-col gap-6 px-8 pb-7 pt-7 max-[859px]:pt-16">
          <CardEditorName :name="card.name" @save="(name) => $emit('setCardTitle', columnId, card?.id, name)" />
          <KanbanDescriptionEditor
            :description="card.description ?? ''"
            @save="(text) => $emit('setCardDescription', columnId, card?.id, text)"
          />
          <CardEditorTasks
            :tasks="card.tasks ?? []"
            @update="(tasks) => $emit('setCardTasks', columnId, card?.id, tasks)"
          />
        </div>

        <aside class="details">
          <div class="detail">
            <label for="card-column">{{ $t("modals.editCard.column") }}</label>
            <div class="relative">
              <PhKanban class="text-dim pointer-events-none absolute left-3 top-[11px] size-4" />
              <select
                id="card-column"
                class="field h-[38px] w-full cursor-pointer appearance-none truncate pl-9 pr-9"
                :value="columnId"
                @change="$emit('moveCard', ($event.target as HTMLSelectElement).value)"
              >
                <option v-for="column in columns" :key="column.id" :value="column.id">{{ column.title }}</option>
              </select>
              <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-3 size-3.5" />
            </div>
          </div>

          <div class="detail">
            <h3>{{ $t("modals.editCard.dueDate") }}</h3>
            <CardEditorDueDate
              :due-date="card.dueDate ?? null"
              :is-relative="card.isDueDateCounterRelative ?? settings.defaultRelativeDueDatesEnabled"
              :is-completed="card.isDueDateCompleted ?? false"
              @update="(...values) => $emit('setCardDueDate', columnId, card?.id, ...values)"
            />
          </div>

          <div class="detail">
            <h3>{{ $t("modals.editCard.tagsTitle") }}</h3>
            <CardEditorTagPicker
              :tags="card.tags ?? []"
              :board-tags="globalTags"
              @update="(tags) => $emit('setCardTags', columnId, card?.id, tags)"
              @create="(tag) => $emit('addGlobalTag', tag)"
              @edit-board-tags="editBoardTags"
            />
          </div>

          <div class="detail">
            <h3>{{ $t("modals.editCard.colorTitle") }}</h3>
            <CardEditorColorPicker
              :color="card.color"
              @update="(color) => $emit('setCardColor', columnId, card?.id, color)"
            />
          </div>

          <div class="actions">
            <button type="button" class="quiet-button action" @click="$emit('duplicateCard')">
              <PhCopy class="size-4" />{{ $t("general.duplicateAction") }}
            </button>
            <button type="button" class="quiet-button action is-danger" @click="$emit('deleteCard')">
              <PhTrash class="size-4" />{{ $t("general.deleteAction") }}
            </button>
          </div>
        </aside>
      </template>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Card, Column, Tag, Task } from "@/types/kanban-types";
import { PhCaretDown, PhCopy, PhKanban, PhTrash, PhX } from "@phosphor-icons/vue";

defineProps<{
  open: boolean;
  card: Card | null;
  columnId: string;
  columns: Column[];
  globalTags: Tag[];
}>();

const emit = defineEmits<{
  closeModal: [];
  setCardColor: [columnId: string, cardId: string | undefined, color: string];
  setCardDescription: [columnId: string, cardId: string | undefined, description: string];
  setCardDueDate: [
    columnId: string,
    cardId: string | undefined,
    dueDate: Date | string | null,
    isCounterRelative: boolean,
    isCompleted: boolean,
  ];
  setCardTags: [columnId: string, cardId: string | undefined, tags: Tag[]];
  setCardTasks: [columnId: string, cardId: string | undefined, tasks: Task[]];
  setCardTitle: [columnId: string, cardId: string | undefined, title: string];
  addGlobalTag: [tag: Tag];
  moveCard: [columnId: string];
  duplicateCard: [];
  deleteCard: [];
  openTagEdit: [];
}>();

const settings = useSettingsStore();

// Every field saves when it loses focus, and clicking a button here already does that
const close = () => emit("closeModal");

const editBoardTags = () => {
  emit("closeModal");
  nextTick(() => emit("openTagEdit"));
};
</script>

<style>
.card-editor {
  position: relative;
  display: flex;
  align-self: flex-start;
  width: 900px;
  max-width: 100%;
  min-height: min(544px, 90%);
  /* A fixed top edge, so opening the calendar or tag list only grows it downwards */
  max-height: calc(100% - 8vh);
  margin-top: 8vh;
  border-radius: 18px;
  background-color: var(--surface-card);
}

.card-editor .details {
  display: flex;
  flex: 1 1 345px;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
  padding: 62px 24px 20px;
  background-color: var(--bg-primary);
}

.card-editor .detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card-editor .detail > label:not(.option),
.card-editor .detail > h3 {
  color: var(--text-mid);
  font-size: 13px;
  font-weight: 600;
}

.card-editor .actions {
  display: flex;
  gap: 6px;
  margin: auto -8px 0;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.card-editor .action {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 10px;
}

.card-editor .action.is-danger {
  color: var(--danger);
}

@media (max-width: 859px) {
  .card-editor {
    flex-direction: column;
  }

  .card-editor > div,
  .card-editor > .details {
    flex: none;
  }

  .card-editor .details {
    padding-top: 24px;
  }
}
</style>
