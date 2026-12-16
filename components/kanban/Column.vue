<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, jynxbt, tareqdayya, qunm00 -->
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
  <section class="kanban-column" :class="columnWidth" :style="{ fontSize }" :aria-label="title">
    <header class="flex min-h-[30px] shrink-0 items-start gap-1 pl-2">
      <input
        v-if="titleEditing"
        ref="titleInput"
        v-model="newTitle"
        v-focus
        class="no-drag field min-w-0 flex-1 px-2 py-0.5 font-semibold"
        :aria-label="$t('components.kanban.column.name')"
        :spellcheck="!settings.disableSpellcheck"
        maxlength="1000"
        type="text"
        @blur="saveTitle"
        @keydown.enter="saveTitle"
        @keydown.esc.stop="stopTitleEditing"
      >
      <div v-else class="flex min-w-0 flex-1 items-baseline gap-2 py-[0.25em] leading-[1.43]">
        <h2 class="min-w-0 font-semibold [overflow-wrap:anywhere]" @click="startTitleEditing">
          {{ title }}
        </h2>
        <span v-if="cardCountDisplayEnabled" class="text-dim text-[0.93em]">{{ cardCount }}</span>
      </div>

      <button
        v-if="addToTopButtonShown"
        type="button"
        class="icon-button no-drag text-dim size-7"
        :aria-label="$t('components.kanban.column.addCardTop')"
        :title="$t('components.kanban.column.addCardTop')"
        @click="startAddingCard(true)"
      >
        <PhPlus class="size-4" />
      </button>
      <Dropdown align="end" @close-auto-focus="keepInputFocus">
        <template #trigger>
          <button
            type="button"
            class="icon-button no-drag text-dim size-7"
            :aria-label="$t('components.kanban.column.options', { columnName: title })"
          >
            <PhDotsThree weight="bold" class="size-[18px]" />
          </button>
        </template>
        <template #content>
          <DropdownMenuItem class="menu-item" @select="startTitleEditing">
            <PhPencilSimple />{{ $t("general.renameAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="startAddingCard(true)">
            <PhPlus />{{ $t("components.kanban.column.addCardTop") }}
          </DropdownMenuItem>
          <div class="menu-separator" />
          <DropdownMenuItem
            class="menu-item is-danger"
            :disabled="cardsList.length === 0"
            @select="$emit('removeAllColumnCards', id)"
          >
            <PhStack />{{ $t("components.kanban.card.deleteAllColumnCardsAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item is-danger" @select="$emit('removeColumn', id)">
            <PhTrash />{{ $t("components.kanban.column.deleteColumnAction") }}
          </DropdownMenuItem>
        </template>
      </Dropdown>
    </header>

    <Container
      ref="cardContainer"
      :get-child-payload="getChildPayload"
      class="column-cards custom-scrollbar"
      drag-class="cursor-grabbing"
      drag-handle-selector=".kanbancard-drag"
      non-drag-area-selector=".no-drag"
      group-name="cards"
      orientation="vertical"
      :get-ghost-parent="getGhostParent"
      @drop="onDrop"
    >
      <Draggable
        v-for="card in filteredCards"
        :key="card.id"
        :class="draggingEnabled ? 'kanbancard-drag' : 'nomoredragging'"
      >
        <div class="pb-2">
          <KanbanCard
            :card="card"
            @disable-dragging="disableDragging"
            @enable-dragging="enableDragging"
            @open-edit-card-modal="openEditCardModal"
            @remove-card="(cardId) => $emit('removeCard', id, cardId)"
            @set-card-name="(cardId, name) => $emit('setCardName', id, cardId, name)"
            @duplicate-card="(cardId) => $emit('duplicateCard', id, cardId)"
          />
        </div>
      </Draggable>
    </Container>

    <form
      v-if="addingCard"
      class="new-card no-drag"
      :class="{ 'is-at-top': addToTop }"
      @submit.prevent="addCard"
    >
      <textarea
        ref="newCardInput"
        v-model="newCardName"
        v-focus
        class="w-full resize-none overflow-hidden bg-transparent font-medium leading-[1.43] outline-none"
        :aria-label="$t('components.kanban.column.addCardPlaceholder')"
        :placeholder="$t('components.kanban.column.addCardPlaceholder')"
        :spellcheck="!settings.disableSpellcheck"
        maxlength="5000"
        rows="1"
        @keydown.enter.prevent="!$event.isComposing && addCard()"
      />
      <div class="flex items-center gap-1.5 text-[0.93em]">
        <button class="primary-button px-3 py-1" type="submit">
          {{ $t("components.kanban.column.addCard") }}
        </button>
        <button class="quiet-button px-2.5 py-1" type="button" @click="stopAddingCard">
          {{ $t("general.cancelAction") }}
        </button>
      </div>
    </form>
    <button v-else type="button" class="add-card no-drag" @click="startAddingCard()">
      <PhPlus class="size-[1.15em]" />
      {{ $t("components.kanban.column.addCard") }}
    </button>
  </section>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";

import emitter from "@/utils/emitter";
import { generateUniqueID } from "@/utils/idGenerator";
import { PhDotsThree, PhPencilSimple, PhPlus, PhStack, PhTrash } from "@phosphor-icons/vue";
import { DropdownMenuItem } from "radix-vue";
//@ts-expect-error, sadly this library does not have ts typings
import { Container, Draggable } from "vue3-smooth-dnd";

const props = defineProps<{
  cardsList: Array<Card>;
  colIndex: number;
  id: string;
  title: string;
  zoomLevel: number;
  addToTopButtonShown?: boolean;
  cardCountDisplayEnabled?: boolean;
  cardSearchQuery?: string;
}>();

const emit = defineEmits<{
  // drag and drop
  (e: "disableDragging"): void;
  (e: "enableDragging"): void;

  // card actions
  (e: "openEditCardModal", columnId: string, el: Card): void;
  (e: "addCard", columnId: string, card: Card, addToTop: boolean | undefined): void;
  (e: "removeCard", columnId: string, cardId: string | undefined): void;
  (e: "removeAllColumnCards", columnId: string): void;
  (e: "setCardName", columnId: string, cardId: string | undefined, name: string): void;
  (e: "duplicateCard", columnId: string, cardId: string | undefined): void;
  (e: "reorderCards", columnId: string, newCardsOrder: Array<Card>): void;

  // column actions
  (e: "updateColumnTitle", columnId: string, title: string): void;
  (e: "removeColumn", columnId: string): void;
  (e: "setColumnEditIndex", columnIndex: number, eventType: string): void;
}>();

const settings = useSettingsStore();
const { openModals } = useModalStack();

provide("columnId", props.id);

// Everything inside is sized in em, so the font size scales the whole column
const ZOOM_LEVELS: Record<number, { width: string; fontSize: string }> = {
  [-1]: { width: "w-48", fontSize: "12.5px" },
  0: { width: "w-64", fontSize: "14px" },
  1: { width: "w-96", fontSize: "18px" },
  2: { width: "w-[560px]", fontSize: "22px" },
};
const columnWidth = computed(() => (ZOOM_LEVELS[props.zoomLevel] ?? ZOOM_LEVELS[0]!).width);
const fontSize = computed(() => (ZOOM_LEVELS[props.zoomLevel] ?? ZOOM_LEVELS[0]!).fontSize);

const cardCount = computed(() => props.cardsList.filter((card) => card.name !== "---").length);

/* Dragging */

const draggingEnabled = ref(true);

const enableDragging = () => {
  draggingEnabled.value = true;
  emit("enableDragging");
};

const disableDragging = () => {
  draggingEnabled.value = false;
  emit("disableDragging");
};

interface DropResult {
  removedIndex: number | null;
  addedIndex: number | null;
  payload: Card;
}

const onDrop = ({ removedIndex, addedIndex, payload }: DropResult) => {
  // Every column hears about every drop, including those it has no part in
  if (removedIndex === null && addedIndex === null) return;

  const cards = [...props.cardsList];
  // The positions count only the cards that match the filter, so find the cards themselves
  const visible = [...filteredCards.value];
  if (removedIndex !== null) {
    const [removed] = visible.splice(removedIndex, 1);
    if (!removed) return;
    cards.splice(cards.indexOf(removed), 1);
  }
  if (addedIndex !== null) {
    const next = visible[addedIndex];
    const previous = visible[addedIndex - 1];
    let position = cards.length;
    if (next) position = cards.indexOf(next);
    else if (previous) position = cards.indexOf(previous) + 1;
    cards.splice(position, 0, payload);
  }
  emit("reorderCards", props.id, cards);
};

const getChildPayload = (index: number) => filteredCards.value[index];

const getGhostParent = () => document.getElementById("kanban-cols-container");

const openEditCardModal = (card: Card) => {
  disableDragging();
  emit("openEditCardModal", props.id, card);
};

/* Column name */

const titleEditing = ref(false);
const newTitle = ref("");
const titleInput = ref<HTMLInputElement | null>(null);

// The closing menu would give focus to its button, away from the field it just opened
const keepInputFocus = (event: Event) => {
  const input = titleEditing.value ? titleInput.value : newCardInput.value;
  if (!input) return;
  event.preventDefault();
  input.focus();
};

const startTitleEditing = () => {
  emit("setColumnEditIndex", props.colIndex, "title-edit");
  disableDragging();
  newTitle.value = props.title;
  titleEditing.value = true;
};

const stopTitleEditing = () => {
  titleEditing.value = false;
  enableDragging();
  emitter.emit("columnActionDone");
};

const saveTitle = () => {
  if (!titleEditing.value) return;
  if (/\S/.test(newTitle.value)) emit("updateColumnTitle", props.id, newTitle.value);
  stopTitleEditing();
};

/* New cards */

const addingCard = ref(false);
const addToTop = ref(false);
const { textarea: newCardInput, input: newCardName } = useTextareaAutosize();
const cardContainer = ref<{ $el: HTMLElement } | null>(null);

const startAddingCard = (atTop = false) => {
  emit("setColumnEditIndex", props.colIndex, "card-add");
  disableDragging();
  newCardName.value = "";
  addToTop.value = atTop;
  addingCard.value = true;
  nextTick(() => newCardInput.value?.focus());
};

const stopAddingCard = () => {
  addingCard.value = false;
  newCardName.value = "";
  enableDragging();
  emitter.emit("columnActionDone");
};

// The form stays open, so several cards can be typed in a row
const addCard = async () => {
  newCardInput.value?.focus();
  if (!/\S/.test(newCardName.value)) return;

  const card: Card = {
    id: generateUniqueID(),
    name: newCardName.value.trim(),
    description: "",
    color: "",
    tasks: [],
    dueDate: null,
    isDueDateCounterRelative: false,
    isDueDateCompleted: false,
    tags: [],
  };
  emit("addCard", props.id, card, addToTop.value);
  newCardName.value = "";

  await nextTick();
  const list = cardContainer.value?.$el;
  list?.scrollTo({ top: addToTop.value ? 0 : list.scrollHeight });
};

/* Signals from the board page */

const onTitleShortcut = (columnId: string) => {
  if (columnId === props.id) startTitleEditing();
};

const onAddCardShortcut = (columnId: string) => {
  if (columnId === props.id) startAddingCard();
  else if (addingCard.value) {
    addingCard.value = false;
    draggingEnabled.value = true;
  }
};

useEventListener(document, "keydown", (e: KeyboardEvent) => {
  // A dialog in front of the board handles its own Escape
  if (e.key === "Escape" && addingCard.value && openModals.value.length === 0) stopAddingCard();
});

onMounted(() => {
  emitter.on("enableColumnTitleEditing", onTitleShortcut);
  emitter.on("enableColumnCardAddMode", onAddCardShortcut);
  emitter.on("columnDraggingOn", enableDragging);
  emitter.on("columnDraggingOff", disableDragging);

  // Cards saved by old versions can lack an ID
  for (const card of props.cardsList) card.id ||= generateUniqueID();
});

onBeforeUnmount(() => {
  emitter.off("enableColumnTitleEditing", onTitleShortcut);
  emitter.off("enableColumnCardAddMode", onAddCardShortcut);
  emitter.off("columnDraggingOn", enableDragging);
  emitter.off("columnDraggingOff", disableDragging);
});

/* Filtering */

const fuzzyMatch = (input: string, str: string) => {
  const inputWords = input.toLowerCase().split(/\s+/);
  const strWords = str.toLowerCase().split(/\s+/);

  let matches = 0;

  inputWords.forEach((inputWord) => {
    strWords.forEach((strWord) => {
      let inputIndex = 0;
      let strIndex = 0;
      let wordMatches = 0;

      while (inputIndex < inputWord.length && strIndex < strWord.length) {
        if (inputWord[inputIndex] === strWord[strIndex]) {
          wordMatches++;
          inputIndex++;
        }
        strIndex++;
      }

      const matchRatio = wordMatches / inputWord.length;
      if (matchRatio >= 0.6) {
        // Adjust the threshold as needed
        matches++;
      }
    });
  });

  return matches === inputWords.length;
};

const filteredCards = computed(() => {
  if (props.cardSearchQuery == null || !/\S/.test(props.cardSearchQuery)) {
    return props.cardsList;
  }

  const searchQuery = props.cardSearchQuery.trim();

  // check for name: filter
  if (searchQuery.startsWith("name:")) {
    const nameQuery = searchQuery.substring(5).trim().toLowerCase();
    if (!nameQuery) return props.cardsList;

    return props.cardsList.filter((card) => {
      const cardName = card.name || "";
      return cardName.toLowerCase().includes(nameQuery);
    });
  }

  // check for tag: filter
  if (searchQuery.startsWith("tag:")) {
    const tagQuery = searchQuery.substring(4).trim().toLowerCase();
    if (!tagQuery) return props.cardsList;

    return props.cardsList.filter((card) => {
      const cardTags = card.tags || [];
      return cardTags.some((tag) => tag.text.toLowerCase().includes(tagQuery));
    });
  }

  // check for description: filter
  if (searchQuery.startsWith("description:")) {
    const descriptionQuery = searchQuery.substring(12).trim().toLowerCase();
    if (!descriptionQuery) return props.cardsList;

    return props.cardsList.filter((card) => {
      const cardDescription = card.description || "";
      return cardDescription.toLowerCase().includes(descriptionQuery);
    });
  }

  // default search (name or tags)
  return props.cardsList.filter((card) => {
    const cardName = card.name;
    const cardTags = card.tags || [];

    return (
      fuzzyMatch(searchQuery, cardName) ||
      cardTags.some((tag) => tag.text.includes(searchQuery))
    );
  });
});
</script>

<style scoped>
.kanban-column {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  padding: 8px;
  border-radius: 14px;
  background-color: var(--surface-column);
}

.column-cards {
  flex: 0 1 auto;
  /* Room for the outline of a card, which the scroll area would cut off */
  margin: 6px -8px 0;
  padding: 2px 8px 0;
  overflow-y: auto;
}

/* The drag library cuts off whatever sticks out, including the card outline */
.column-cards.smooth-dnd-container.vertical > :deep(.smooth-dnd-draggable-wrapper) {
  overflow: visible;
}

.new-card {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 0.7em;
  margin: 2px 0 4px;
  padding: 0.78em 0.86em;
  border-radius: 10px;
  background-color: var(--surface-card);
  box-shadow: 0 0 0 2px var(--accent);
}

.new-card textarea:focus-visible {
  outline: none;
}

.new-card textarea::placeholder {
  color: var(--text-dim);
}

.new-card.is-at-top {
  order: 1;
  margin: 8px 0 2px;
}

.new-card.is-at-top ~ *,
.kanban-column:has(.is-at-top) .column-cards {
  order: 2;
}

.add-card {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 0.5em;
  padding: 0.45em 0.6em;
  border-radius: 9px;
  color: var(--text-dim);
  transition: background-color var(--motion-fast);
}

.add-card:hover {
  background-color: var(--surface-hover);
}
</style>
