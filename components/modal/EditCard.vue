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
    panel-class="card-editor"
    @closeModal="$emit('closeModal')"
  >
    <template #content>
      <template v-if="card">
        <button
          type="button"
          class="icon-button close-editor size-9"
          :aria-label="$t('general.closeAction')"
          @click="close"
        >
          <PhX class="size-5" />
        </button>

        <div class="content custom-scrollbar">
          <p v-if="card.number" class="card-number text-dim-2" :title="$t('modals.editCard.cardNumber')">
            #{{ card.number }}
          </p>
          <CardEditorName :name="card.name" @save="(name) => $emit('setCardTitle', columnId, card?.id, name)" />
          <KanbanDescriptionEditor
            :description="card.description ?? ''"
            @save="(text) => $emit('setCardDescription', columnId, card?.id, text)"
          />
          <CardEditorTasks
            :tasks="card.tasks ?? []"
            @update="(tasks) => $emit('setCardTasks', columnId, card?.id, tasks)"
          />
          <CardEditorComments
            :comments="card.comments ?? []"
            @add="(text) => $emit('addComment', columnId, card?.id, text)"
            @edit="(id, text) => $emit('editComment', columnId, card?.id, id, text)"
            @delete="(id) => $emit('deleteComment', columnId, card?.id, id)"
          />
        </div>

        <aside class="details">
          <div class="fields custom-scrollbar">
            <CardEditorSelect
              :label="$t('modals.editCard.column')"
              :value="columnId"
              :options="columns.map(({ id, title }) => ({ value: id, label: title }))"
              :icon="PhKanban"
              @change="(id) => $emit('moveCard', id)"
            />
            <CardEditorSelect
              :label="$t('modals.editCard.type')"
              :value="card.type ?? ''"
              :options="optionsOf(CARD_TYPES, 'types')"
              :icon="typeOption?.icon ?? PhShapes"
              :icon-color="iconColor(typeOption?.color)"
              @change="(type) => $emit('setCardType', columnId, card?.id, (type || undefined) as Card['type'])"
            />
            <CardEditorSelect
              :label="$t('modals.editCard.priority')"
              :value="card.priority ?? ''"
              :options="optionsOf(CARD_PRIORITIES, 'priorities')"
              :icon="priorityOption?.icon ?? PhFlag"
              :icon-color="iconColor(priorityOption?.color)"
              @change="
                (priority) => $emit('setCardPriority', columnId, card?.id, (priority || undefined) as Card['priority'])
              "
            />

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

            <CardEditorSelect
              :label="$t('pages.journey.heading')"
              :value="journeyChoice"
              :options="[automaticJourney, 'on', 'off'].map((value) => ({ value, label: $t(`modals.editCard.journey.${value}`) }))"
              :icon="PhPath"
              @change="(value) => $emit('setCardOnJourney', columnId, card?.id, value === automaticJourney ? undefined : value === 'on')"
            />

            <NuxtLink
              v-if="card.number && isOn"
              :to="{ path: '/journey', query: { card: card.number } }"
              class="quiet-button -mt-2 flex min-h-8 items-center gap-2 px-2 py-1"
              :aria-label="$t('modals.editCard.journey.show', { progress })"
            >
              <span class="min-w-0 flex-1">{{ progress }}</span><PhArrowRight class="size-4 shrink-0" />
            </NuxtLink>

            <div v-if="journey?.environments.length && release" class="detail">
              <h3>{{ $t("pages.journey.release.label") }}</h3>
              <JourneyEnvironments
                :release="release"
                @change="(environmentId, change) => $emit('setDeployment', columnId, card?.id, environmentId, change)"
              />
            </div>

            <CardEditorLinks :card="card" @update="(links) => $emit('setCardLinks', columnId, card?.id, links)" />

            <div class="detail">
              <h3>{{ $t("modals.editCard.colorTitle") }}</h3>
              <CardEditorColorPicker
                :color="card.color"
                @update="(color) => $emit('setCardColor', columnId, card?.id, color)"
              />
            </div>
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
import type { BoardJourney, Card, Column, Tag, Task } from "@/types/kanban-types";
import { CARD_PRIORITIES, CARD_TYPES, type CardFieldOption } from "@/utils/cardFields";
import type { CardLinks } from "@/utils/cardLinks";
import { ensureReadable } from "@/utils/contrast";
import { isOnJourney, journeyView, type DeploymentChange } from "@/utils/journey";
import { PhArrowRight, PhCopy, PhFlag, PhKanban, PhPath, PhShapes, PhTrash, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  open: boolean;
  card: Card | null;
  columnId: string;
  columns: Column[];
  globalTags: Tag[];
  /** The board's own journey, when it has one. */
  journey?: BoardJourney;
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
  setCardLinks: [columnId: string, cardId: string | undefined, links: CardLinks];
  setCardOnJourney: [columnId: string, cardId: string | undefined, isOn: boolean | undefined];
  setDeployment: [columnId: string, cardId: string | undefined, environmentId: string, change: DeploymentChange];
  setCardTasks: [columnId: string, cardId: string | undefined, tasks: Task[]];
  setCardTitle: [columnId: string, cardId: string | undefined, title: string];
  setCardType: [columnId: string, cardId: string | undefined, type: Card["type"]];
  setCardPriority: [columnId: string, cardId: string | undefined, priority: Card["priority"]];
  addGlobalTag: [tag: Tag];
  addComment: [columnId: string, cardId: string | undefined, text: string];
  editComment: [columnId: string, cardId: string | undefined, commentId: string, text: string];
  deleteComment: [columnId: string, cardId: string | undefined, commentId: string];
  moveCard: [columnId: string];
  duplicateCard: [];
  deleteCard: [];
  openTagEdit: [];
}>();

const { t } = useI18n();
const settings = useSettingsStore();
const tokens = useThemeTokens();

const column = computed(() => props.columns.find(({ id }) => id === props.columnId) ?? { title: "" });
const view = computed(() => props.card && journeyView(props.card, column.value, { journey: props.journey }));
const release = computed(() => view.value?.release);
const { progressText } = useJourneyNames();
const progress = computed(() => (view.value ? progressText(view.value) : ""));
const isOn = computed(() => !!props.card && isOnJourney(props.card, column.value, { journey: props.journey }));
// Names the choice that leaves it to the column and tags, by what that comes to now
const automaticJourney = computed(() => {
  if (!props.card) return "automaticOff";
  const card = { ...props.card, journey: { ...props.card.journey, isOn: undefined } };
  return isOnJourney(card, column.value, { journey: props.journey }) ? "automaticOn" : "automaticOff";
});
const journeyChoice = computed(() => {
  const isOn = props.card?.journey?.isOn;
  if (isOn === undefined) return automaticJourney.value;
  return isOn ? "on" : "off";
});
const typeOption = computed(() => CARD_TYPES.find(({ value }) => value === props.card?.type));
const priorityOption = computed(() => CARD_PRIORITIES.find(({ value }) => value === props.card?.priority));

const optionsOf = (options: CardFieldOption<string>[], names: string) =>
  ["", ...options.map(({ value }) => value)].map((value) => ({
    value,
    label: t(`modals.editCard.${names}.${value || "none"}`),
  }));

const iconColor = (color: string | undefined) =>
  color && ensureReadable(color, tokens.value.text, [tokens.value.card], 3);

// Every field saves when it loses focus, and clicking a button here already does that
const close = () => emit("closeModal");

const editBoardTags = () => {
  emit("closeModal");
  nextTick(() => emit("openTagEdit"));
};
</script>

<style>
/* The size stays the same for every card. Each side scrolls on its own. */
.modal-panel.card-editor {
  position: relative;
  display: flex;
  width: 1200px;
  max-width: 100%;
  height: min(900px, 100%);
  overflow: hidden;
  border-radius: 18px;
  background-color: var(--surface-card);
}

.card-editor .close-editor {
  position: absolute;
  top: 14px;
  right: 18px;
  z-index: 2;
}

.card-editor .content {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
  padding: 28px 36px;
  overflow-y: auto;
}

/* Sits just above the name, closer than the gap between sections */
.card-editor .card-number {
  margin-bottom: -20px;
  font-size: 0.9rem;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* Long content scrolls, instead of being squeezed */
.card-editor .content > *,
.card-editor .fields > * {
  flex-shrink: 0;
}

.card-editor .details {
  display: flex;
  flex: 0 0 360px;
  flex-direction: column;
  min-width: 0;
  /* Leaves room for the close button above the fields */
  padding-top: 58px;
  background-color: var(--bg-primary);
}

.card-editor .fields {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 20px;
  min-height: 0;
  padding: 4px 24px 24px;
  overflow-y: auto;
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
  flex-shrink: 0;
  gap: 6px;
  margin: 0 16px;
  padding: 12px 0;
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

/* Too narrow for two sides: one column that scrolls as a whole */
@media (max-width: 859px) {
  .modal-panel.card-editor {
    flex-direction: column;
    overflow-y: auto;
  }

  .card-editor .close-editor {
    position: sticky;
    top: 12px;
    right: auto;
    align-self: flex-end;
    margin: 12px 14px -28px 0;
    background-color: var(--surface-card);
  }

  .card-editor .content,
  .card-editor .details,
  .card-editor .fields {
    flex: none;
    overflow: visible;
  }

  .card-editor .details {
    padding-top: 20px;
  }
}
</style>
