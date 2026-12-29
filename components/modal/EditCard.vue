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
    @closeModal="close()"
  >
    <template #content>
      <template v-if="card">
        <button
          type="button"
          class="icon-button close-editor size-9"
          :aria-label="$t('general.closeAction')"
          @click="close()"
        >
          <PhX class="size-5" />
        </button>

        <div class="main">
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
            <CardEditorAttachments
              :key="card.id"
              ref="attachmentsSection"
              :card="card"
              :copies="copies"
              @pick="pickFiles"
              @link="(url, name) => $emit('attachLink', url, name)"
              @rename="(id, name) => $emit('renameAttachment', id, name)"
              @remove="(id) => $emit('removeAttachment', id)"
              @set-cover="(id) => $emit('setCover', id)"
              @locate="(id) => $emit('locateAttachment', id)"
              @dismiss-copy="(key) => $emit('dismissCopy', key)"
              @jump="(id) => commentsSection?.show(id)"
            />
            <CardEditorComments
              ref="commentsSection"
              :card="card"
              @add="(text, sources, done) => $emit('addComment', text, sources, done)"
              @edit="(id, text) => $emit('editComment', columnId, card?.id, id, text)"
              @delete="(id) => $emit('deleteComment', columnId, card?.id, id)"
              @open-attachment="(id) => attachmentsSection?.open(id)"
            />
          </div>

          <div v-if="dragging" class="drop-zones">
            <div data-drop-zone="card" class="drop-zone flex-1" :class="{ 'is-over': zone === 'card' }">
              <PhPaperclip class="size-[22px]" />{{ $t("components.attachments.attachToCard") }}
            </div>
            <div data-drop-zone="comment" class="drop-zone h-[152px]" :class="{ 'is-over': zone === 'comment' }">
              <PhChatCircle class="size-[22px]" />{{ $t("components.attachments.addToComment") }}
            </div>
          </div>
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
            <button type="button" class="quiet-button action is-danger" @click="close(() => $emit('deleteCard'))">
              <PhTrash class="size-4" />{{ $t("general.deleteAction") }}
            </button>
          </div>
        </aside>
      </template>
    </template>
  </Modal>
  <ModalConfirmation
    :open="discardVisible"
    :close-button-text="$t('general.cancelAction')"
    :confirm-button-text="$t('components.attachments.draftsDiscard')"
    :title="$t('components.attachments.draftsCloseTitle')"
    @closeModal="keepDrafts"
    @confirmAction="discardDrafts"
  />
</template>

<script setup lang="ts">
import type { CommentDone } from "@/components/card-editor/Comments.vue";
import type { FileCopy } from "@/composables/useFileCopies";
import type { DropZone } from "@/composables/useFileDrop";
import type { BoardJourney, Card, Column, Tag, Task } from "@/types/kanban-types";
import type { FileSource } from "@/utils/attachmentFiles";
import { CARD_PRIORITIES, CARD_TYPES, type CardFieldOption } from "@/utils/cardFields";
import type { CardLinks } from "@/utils/cardLinks";
import { ensureReadable } from "@/utils/contrast";
import emitter from "@/utils/emitter";
import { isOnJourney, journeyView, type DeploymentChange } from "@/utils/journey";
import {
  PhArrowRight, PhChatCircle, PhCopy, PhFlag, PhKanban, PhPaperclip, PhPath, PhShapes, PhTrash, PhX,
} from "@phosphor-icons/vue";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useEventListener } from "@vueuse/core";

const props = defineProps<{
  open: boolean;
  card: Card | null;
  columnId: string;
  columns: Column[];
  globalTags: Tag[];
  /** The board's own journey, when it has one. */
  journey?: BoardJourney;
  /** Files being copied for this card, and those that could not be. */
  copies: FileCopy[];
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
  addComment: [text: string, sources: FileSource[], done: CommentDone];
  editComment: [columnId: string, cardId: string | undefined, commentId: string, text: string];
  deleteComment: [columnId: string, cardId: string | undefined, commentId: string];
  attachFiles: [sources: FileSource[]];
  attachLink: [url: string, name: string];
  renameAttachment: [id: string, name: string];
  removeAttachment: [id: string];
  setCover: [id: string | null];
  locateAttachment: [id: string];
  dismissCopy: [key: string];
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

const attachmentsSection = ref<{ open: (id: string) => void } | null>(null);
const commentsSection = ref<{
  show: (commentId: string) => void;
  addDrafts: (sources: FileSource[]) => void;
  hasDrafts: () => boolean;
  focus: () => void;
} | null>(null);

/**
 * Closing. Every field saves when it loses focus, and clicking a button here already does that.
 * Only files waiting in the comment box would be lost, so then it asks first.
 */
const discardVisible = ref(false);
let afterClosing: (() => void) | undefined;

const closeNow = (next?: () => void) => {
  emit("closeModal");
  if (next) nextTick(next);
};
const close = (next?: () => void) => {
  if (!commentsSection.value?.hasDrafts()) return closeNow(next);
  afterClosing = next;
  emitter.emit("openModalWithCustomDescription", { description: t("components.attachments.draftsClose") });
  discardVisible.value = true;
};
const discardDrafts = () => {
  discardVisible.value = false;
  closeNow(afterClosing);
};
// Also follows a discard, as the question closes itself then
const keepDrafts = () => {
  if (!discardVisible.value) return;
  discardVisible.value = false;
  // Once the closing question has given focus back
  nextTick(() => setTimeout(() => commentsSection.value?.focus()));
};

// Another page, or a card on another board, closes this one too
const router = useRouter();
const stopGuarding = router.beforeEach((to, from) => {
  if (!props.open || to.path === from.path || !commentsSection.value?.hasDrafts()) return;
  close(() => router.push(to.fullPath));
  return false;
});
onBeforeUnmount(stopGuarding);

const editBoardTags = () => close(() => emit("openTagEdit"));

/**
 * Attaching files: with the button, by dropping them anywhere, or by pasting. Those for a comment
 * wait in its box until it is sent.
 */

const pickFiles = async () => {
  const paths = await openDialog({ multiple: true });
  if (paths?.length) emit("attachFiles", paths.map((path) => ({ path })));
};

// A dialog over this one, such as a preview, hides what would be added
const { openModals } = useModalStack();
const canAttach = () => props.open && !!props.card && openModals.value.length === 1;

const take = (sources: FileSource[], target: DropZone) =>
  target === "comment" ? commentsSection.value?.addDrafts(sources) : emit("attachFiles", sources);

const { dragging, zone } = useFileDrop({
  active: canAttach,
  onDrop: (paths, target) => take(paths.map((path) => ({ path })), target),
});

/** The files on the clipboard. When it also holds text, a text field gets the text instead. */
const takePastedFiles = (event: ClipboardEvent): File[] => {
  const files = [...(event.clipboardData?.files ?? [])];
  const inField = event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]");
  if (files.length === 0 || (inField && event.clipboardData!.types.includes("text/plain"))) return [];
  event.preventDefault();
  event.stopPropagation();
  return files;
};

// Emits at once: by the time a file is read, another card can be open
const attachPasted = (event: ClipboardEvent) => {
  if (!canAttach()) return;
  const files = takePastedFiles(event);
  if (files.length === 0) return;
  // Swedish writes the local time as 2026-12-30 09:15:00
  const date = new Date().toLocaleString("sv-SE").replaceAll(":", ".");
  const inCommentBox = event.target instanceof Element && event.target.closest(".composer");
  take(files.map((blob) => ({
    // Browsers name every pasted image image.png
    name: blob.name && blob.name !== "image.png" ? blob.name : `${t("components.attachments.pastedImage", { date })}.png`,
    blob,
  })), inCommentBox ? "comment" : "card");
};
// On the document, as focus can be anywhere, and before the description editor takes an image for itself
useEventListener(document, "paste", attachPasted, { capture: true });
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

.card-editor .main {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
}

.card-editor .drop-zones {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px;
}

.card-editor .drop-zone {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 2px dashed var(--accent);
  border-radius: 12px;
  background-color: color-mix(in srgb, var(--accent-soft) 94%, transparent);
  color: var(--accent-ink);
  font-size: 16px;
  font-weight: 600;
}

.card-editor .drop-zone.is-over {
  border-style: solid;
  background-color: var(--accent);
  color: var(--on-accent);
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

  .card-editor .main,
  .card-editor .details,
  .card-editor .fields {
    flex: none;
    overflow: visible;
  }

  .card-editor .content {
    overflow: visible;
  }

  /* Over what is in view, as the card can be scrolled. The inset is the space around the dialog. */
  .card-editor .drop-zones {
    position: fixed;
    inset: 16px;
  }

  .card-editor .details {
    padding-top: 20px;
  }
}
</style>
