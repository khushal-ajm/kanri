<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, tareqdayya, alexlalves -->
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
  <div v-if="boardContent" class="relative flex h-full flex-col overflow-hidden">
    <ModalCustomBackground
      v-if="bgImageLoaded"
      :open="showCustomBgModal"
      :background="bgCustom"
      :bg-blur-prop="bgBlur"
      :bg-brightness-prop="bgBrightness"
      @closeModal="showCustomBgModal = false"
      @resetBackground="resetBackground"
      @setBackground="setBackgroundImage"
      @setBlur="setBlur"
      @setBrightness="setBrightness"
    />
    <ModalCardTags
      :open="editTagModalVisible"
      :tags="boardContent?.globalTags ?? []"
      @closeModal="editTagModalVisible = false"
      @setTagColor="board.setGlobalTagColor"
      @removeTag="board.removeGlobalTag"
      @updateTagName="board.updateGlobalTagName"
    />
    <ModalEditCard
      :open="editCardModalVisible"
      :card="currentlyActiveCardInfo.card"
      :column-id="activeCardColumnId"
      :columns="boardContent.columns"
      :global-tags="boardContent?.globalTags ?? []"
      :journey="boardContent.journey"
      :copies="copies.filter(({ owner }) => owner === currentlyActiveCardInfo.card?.id)"
      @closeModal="closeEditCardModal"
      @setCardColor="board.setCardColor"
      @setCardType="board.setCardType"
      @setCardPriority="board.setCardPriority"
      @setCardDescription="board.setCardDescription"
      @setCardTasks="board.setCardTasks"
      @setCardTitle="board.setCardName"
      @setCardDueDate="board.setCardDueDate"
      @setCardTags="board.setCardTags"
      @addComment="addComment"
      @editComment="board.editCardComment"
      @deleteComment="removeComment"
      @setCardLinks="board.setCardLinks"
      @setCardOnJourney="board.setCardOnJourney"
      @setDeployment="board.setDeployment"
      @attachFiles="attachFiles"
      @attachLink="attachLink"
      @renameAttachment="renameAttachment"
      @removeAttachment="removeAttachment"
      @setCover="setCover"
      @locateAttachment="locateAttachment"
      @dismissCopy="dismissCopy"
      @addGlobalTag="board.addGlobalTag"
      @openTagEdit="editTagModalVisible = true"
      @moveCard="moveActiveCard"
      @duplicateCard="duplicateActiveCard"
      @deleteCard="deleteActiveCard"
    />
    <ModalJourneySetup
      :open="journeySetupVisible"
      :board="boardContent"
      @closeModal="journeySetupVisible = false"
      @save="board.setJourney"
    />
    <ModalRenameBoard
      :open="renameBoardModalVisible"
      @closeModal="renameBoardModalVisible = false"
      @renameBoard="(_, title) => board.renameBoard(title)"
    />
    <ModalConfirmation
      :open="deleteBoardModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('general.deleteAction')"
      :title="$t('pages.kanban.deleteBoardAction') + '?'"
      @closeModal="deleteBoardModalVisible = false"
      @confirmAction="deleteBoard"
    />
    <ModalConfirmation
      :open="removeColumnModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('general.deleteAction')"
      :title="$t('components.kanban.column.deleteColumnAction') + '?'"
      @closeModal="columnRemoveDialog.cancel()"
      @confirmAction="columnRemoveDialog.confirm(true)"
    />
    <ModalConfirmation
      :open="removeAllColumnCardsModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('general.deleteAction')"
      :title="$t('components.kanban.card.deleteAllColumnCardsConfirmationTitle') + '?'"
      @closeModal="allColumnCardsRemoveDialog.cancel()"
      @confirmAction="allColumnCardsRemoveDialog.confirm(true)"
    />
    <ModalConfirmation
      class="above-modals"
      :open="attachmentToOpen !== null"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('components.attachments.openRiskyConfirm')"
      :title="$t('components.attachments.openRiskyTitle', { name: attachmentToOpen?.attachment.fileName ?? '' })"
      @closeModal="attachmentToOpen = null"
      @confirmAction="attachmentToOpen?.open()"
    />

    <div class="bg-custom pointer-events-none absolute inset-0" :style="cssVars" />

    <header class="relative z-10 flex h-16 shrink-0 items-center gap-2.5 px-6">
      <div class="min-w-0 flex-1">
        <input
          v-if="boardTitleEditing"
          v-model="newBoardTitle"
          v-focus
          class="field board-title-field h-10 w-full max-w-xl px-2 text-[21px] font-semibold"
          :aria-label="$t('modals.newBoard.name')"
          maxlength="500"
          type="text"
          @blur="saveBoardTitle"
          @keydown.enter="saveBoardTitle"
          @keydown.esc="boardTitleEditing = false"
        >
        <h1 v-else class="truncate text-[21px] font-semibold tracking-tight" :class="boardTitleColor">
          <button
            type="button"
            class="max-w-full truncate rounded-md align-bottom"
            :title="$t('modals.renameBoard.title')"
            @click="startBoardTitleEditing"
          >
            {{ boardContent.title }}
          </button>
        </h1>
      </div>

      <KanbanFilterField ref="filterField" />

      <Dropdown align="end">
        <template #trigger>
          <button type="button" class="board-options" :aria-label="$t('pages.kanban.boardOptions')">
            <PhDotsThree weight="bold" class="size-5" />
          </button>
        </template>

        <template #content>
          <DropdownMenuItem class="menu-item min-w-60" @select="renameBoardModal(boardContent?.id)">
            <PhPencilSimple />{{ $t("general.renameAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="editTagModalVisible = true">
            <PhTag />{{ $t("pages.kanban.editTags") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="journeySetupVisible = true">
            <PhPath />{{ $t("pages.kanban.journeySetup") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="showCustomBgModal = true">
            <PhImage />{{ $t("pages.kanban.changeBackground") }}
          </DropdownMenuItem>
          <KanbanZoomMenuRow />
          <div class="menu-separator" />
          <DropdownMenuItem class="menu-item" @select="toggleBoardPin">
            <PhPushPin />
            {{ board.isPinned.value ? $t("pages.kanban.unpinBoardAction") : $t("pages.kanban.pinBoardAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="duplicateBoard">
            <PhCopy />{{ $t("general.duplicateAction") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="exportBoard(boardContent, t, locale)">
            <PhExport />{{ $t("general.exportAction") }}
          </DropdownMenuItem>
          <div class="menu-separator" />
          <DropdownMenuItem class="menu-item is-danger" @select="deleteBoardModal(boardContent?.id)">
            <PhTrash />{{ $t("pages.kanban.deleteBoardAction") }}
          </DropdownMenuItem>
        </template>
      </Dropdown>
    </header>
    <KanbanFilterChips @focus-field="filterField?.focus()" />

    <div
      id="kanban-cols-container"
      v-dragscroll:nochilddrag
      class="custom-scrollbar-horizontal relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden"
    >
      <div class="pointer-events-none h-full w-max min-w-full px-6 pb-5 pt-1" :class="{ 'is-short': noMatches }">
        <Container
          non-drag-area-selector=".no-drag"
          orientation="horizontal"
          class="columns"
          drag-handle-selector=".dragging-handle"
          group-name="columns"
          :get-ghost-parent="getGhostParent"
          :get-child-payload="(index: number) => boardContent?.columns[index]"
          @drop="onDrop"
        >
          <Draggable v-for="(column, index) in boardContent.columns" :key="column.id">
            <KanbanColumn
              :id="column.id"
              :cards-list="column.cards"
              class="pointer-events-auto"
              :class="draggingEnabled ? 'dragging-handle' : 'nomoredragging'"
              :col-index="index"
              :title="column.title"
              :zoom-level="columnZoomLevel"
              :add-to-top-button-shown="addToTopOfColumnButtonEnabled"
              :card-count-display-enabled="displayColumnCardCountEnabled"
              @disableDragging="draggingEnabled = false"
              @enableDragging="draggingEnabled = true"
              @openEditCardModal="openEditCardModal"
              @addCard="board.createCard"
              @removeCard="removeCard"
              @removeAllColumnCards="removeAllColumnCards"
              @removeColumn="removeColumn"
              @setColumnEditIndex="setColumnEditIndex"
              @updateColumnTitle="board.setColumnTitle"
              @setCardName="board.setCardName"
              @duplicateCard="board.duplicateCard"
              @reorderCards="board.reorderCards"
            />
          </Draggable>
          <button
            type="button"
            class="add-column no-drag pointer-events-auto"
            :aria-label="$t('pages.kanban.addColumn')"
            :title="$t('pages.kanban.addColumn')"
            @click="board.addColumn()"
          >
            <PhPlus class="size-[18px]" />
            <span v-if="boardContent.columns.length === 0">{{ $t("pages.kanban.addColumn") }}</span>
          </button>
        </Container>
        <KanbanFilterNoMatches v-if="noMatches" />
      </div>
    </div>
  </div>
  <div v-else class="flex h-screen w-screen items-center justify-center"/>
</template>

<script setup lang="ts">
import type { CommentDone } from "@/components/card-editor/Comments.vue";
import type { FailedCopy } from "@/composables/useFileCopies";
import type { Card } from "@/types/kanban-types";
import { discardFile, sourceName, type FileSource, type StoredFile } from "@/utils/attachmentFiles";
import { isDivider } from "@/utils/cardValues";
import { agentDisplayName } from "@/utils/comments";
import { applyDrag } from "@/utils/drag-n-drop";
import emitter, { type Events } from "@/utils/emitter";

import {
  PhCopy,
  PhDotsThree,
  PhExport,
  PhImage,
  PhPath,
  PhPencilSimple,
  PhPlus,
  PhPushPin,
  PhTag,
  PhTrash,
} from "@phosphor-icons/vue";
import { DropdownMenuItem } from "radix-vue";

import { exportBoard } from "@/utils/exportBoard";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useConfirmDialog } from "@vueuse/core";
//@ts-expect-error this library doesn't have types
import { Container, Draggable } from "vue3-smooth-dnd";
import { useI18n } from "vue-i18n";
import { useBoard } from "@/composables/useBoard";
import { boardFilterKey, useBoardFilter } from "@/composables/useBoardFilter";
import { useBackgroundImage } from "@/composables/useBackgroundImage";

const route = useRoute();
const router = useRouter();

const { t, locale } = useI18n();

const settings = useSettingsStore();
const { openModals } = useModalStack();
const boardsStore = useBoardsStore();

const draggingEnabled = ref(true);

const boardTitleEditing = ref(false);

const columnCardAddMode = ref(false);
const columnTitleEditing = ref(false);
const columnEditIndex = ref(0);
const { 
  columnZoomLevel, 
  displayColumnCardCountEnabled, 
  addToTopOfColumnButtonEnabled 
} = storeToRefs(settings);

const editCardModalVisible = ref(false);

const currentlyActiveCardInfo: {
  card: Card | null;
  columnId: string;
} = reactive({ card: null, columnId: "" });

// The open card's column, found by the card's ID, so edits still reach the
// card after something else (such as an agent) moves it to another column
const activeCardColumnId = computed(() => {
  const cardId = currentlyActiveCardInfo.card?.id;
  const column = cardId && boardContent.value?.columns.find((c) => c.cards.some((card) => card.id === cardId));
  return column ? column.id : currentlyActiveCardInfo.columnId;
});

const removeColumnModalVisible = ref(false);
const removeAllColumnCardsModalVisible = ref(false);
const deleteBoardModalVisible = ref(false);
const renameBoardModalVisible = ref(false);

const editTagModalVisible = ref(false);
const journeySetupVisible = ref(false);

const columnRemoveDialog = useConfirmDialog(removeColumnModalVisible);
const allColumnCardsRemoveDialog = useConfirmDialog(removeAllColumnCardsModalVisible);

const board = useBoard(computed(() => route.params.id as string));
const { board: boardContent } = board;

const filter = useBoardFilter(boardContent);
provide(boardFilterKey, filter);
const filterField = ref<{ focus: () => void } | null>(null);

const {
  bgCustom,
  showCustomBgModal,
  bgImageLoaded,
  bgBlur,
  bgBrightness,
  boardTitleColor,
  cssVars,
  initBackgroundImage,
  setBackgroundImage,
  resetBackground,
  setBlur,
  setBrightness,
} = useBackgroundImage(boardContent);

onMounted(async () => {
  // await loadCurrentBoard();
  await board.init();

  if (!boardContent.value) {
    console.error("Could not resolve board!");
    router.push("/");
    return;
  }

  await initBackgroundImage();

  document.addEventListener("keydown", keyDownListener);

  columnEditIndex.value =
    boardContent.value.columns.length !== 0 ? boardContent.value.columns.length - 1 : -1;

  emitter.on("columnActionDone", onColumnActionDone);
  emitter.on("confirmOpenAttachment", askToOpen);

  openLinkedCard();
});

/**
 * Keyboard shortcut handler + utility methods
 */

onBeforeUnmount(async () => {
  document.removeEventListener("keydown", keyDownListener);

  emitter.off("columnActionDone", onColumnActionDone);
  emitter.off("confirmOpenAttachment", askToOpen);
});

const onColumnActionDone = () => {
  columnCardAddMode.value = false;
  columnTitleEditing.value = false;
};

enum shortcutKeys {
  "ArrowLeft",
  "ArrowRight",
  "b",
  "d",
  "n",
  "t",
  "h",
  "l",
  "+",
  "-",
}

const setColumnEditIndex = (columnIndex: number, eventType: string) => {
  columnEditIndex.value = columnIndex;

  switch (eventType) {
    case "card-add":
      columnCardAddMode.value = true;
      break;

    case "title-edit":
      columnTitleEditing.value = true;
      break;

    default:
      break;
  }
};

const increaseZoomLevel = () => {
  if (columnZoomLevel.value + 1 > 2) return;
  columnZoomLevel.value++;
  settings.setColumnZoomLevel(columnZoomLevel.value);
};

const decreaseZoomLevel = () => {
  if (columnZoomLevel.value - 1 < -1) return;
  columnZoomLevel.value--;
  settings.setColumnZoomLevel(columnZoomLevel.value);
};

const keyDownListener = (e: KeyboardEvent) => {
  const controlOrMetaPressed: boolean = e.ctrlKey || e.metaKey;
  const controlIsOnlyKeyPressed: boolean =
    e.key == "Control" && e.location == 1;
  const metaIsOnlyKeyPressed: boolean = e.key == "Meta";

  // Disable reloads to prevent unintended data loss
  if (e.key === "F5" || (controlOrMetaPressed && e.key === "R")) {
    e.preventDefault();
  }

  // The board is behind the dialog, so its shortcuts must not change it
  if (openModals.value.length > 0) return;

  // All shortcuts need control as a required key, but we don't want only control to trigger something
  if (!controlOrMetaPressed || controlIsOnlyKeyPressed || metaIsOnlyKeyPressed)
    return;

  // We do not want to override any shortcuts except the ones we mapped in the app
  if (!Object.keys(shortcutKeys).includes(e.key)) return;

  // Arrow key left to decrease
  if ((e.key === "ArrowLeft" || e.key === "h") && e.altKey) {
    if (columnEditIndex.value === 0 && boardContent.value.columns.length !== 0) {
      columnEditIndex.value = boardContent.value.columns.length - 1;
    } else {
      columnEditIndex.value--;
    }
  }

  // Arrow key right to increase
  if ((e.key === "ArrowRight" || e.key === "l") && e.altKey) {
    if (
      columnEditIndex.value == boardContent.value.columns.length - 1 &&
      boardContent.value.columns.length !== 0
    ) {
      columnEditIndex.value = 0;
    } else {
      columnEditIndex.value++;
    }
  }

  // Ctrl + B for new board
  if (e.key === "b") {
    board.addColumn();
    scrollView();
    return;
  }

  if (e.key === "+") {
    increaseZoomLevel();
  }

  if (e.key === "-") {
    decreaseZoomLevel();
  }

  const columnID =
    boardContent.value.columns.length !== 0 &&
    boardContent.value.columns[columnEditIndex.value]
      ? boardContent.value.columns[columnEditIndex.value].id
      : "-1";

  if (columnID === "-1") return; // Guard clause to prevent impossible actions

  // ctrl + d for deleting the last column
  if (e.key === "d") {
    columnEditIndex.value =
      boardContent.value.columns.length !== 0 ? boardContent.value.columns.length - 1 : -1;
    const lastColumnID = boardContent.value.columns[columnEditIndex.value].id;

    removeColumn(lastColumnID);
    return;
  }

  // ctrl + t for enabling title editing for the last column
  if (e.key === "t" || (columnTitleEditing.value === true && e.altKey)) {
    columnTitleEditing.value = true;
    emitter.emit("enableColumnTitleEditing", columnID);
    return;
  }

  // ctrl + n for new card in the last column
  if (e.key === "n" || (columnCardAddMode.value === true && e.altKey)) {
    columnCardAddMode.value = true;
    emitter.emit("enableColumnCardAddMode", columnID);
    return;
  }
};

/**
 * Utility methods for drag and drop and misc.
 */

const scrollView = () => {
  const columns = document.getElementsByClassName("kanban-column");
  if (!columns || columns.length === 0) return;

  columns[columns.length - 1].scrollIntoView({
    behavior: settings.animationsEnabled ? "smooth" : "auto",
    inline: "end",
  });
};

const onDrop = (dropResult: object) => {
  if (!boardContent.value) return;

  const dragResult = applyDrag(boardContent.value.columns, dropResult);
  board.reorderColumns(dragResult);
};

/**
 * Kanban card utility methods for editing, deleting, etc.
 */

// Kanban card modal
const openEditCardModal = (columnId: string, el: Card) => {
  currentlyActiveCardInfo.columnId = columnId;
  currentlyActiveCardInfo.card = el;

  nextTick(() => {
    editCardModalVisible.value = true;
    draggingEnabled.value = false;
  });
};

/** Opens the card named in the address, as in `?card=<id>`, and then clears the address. */
const openLinkedCard = () => {
  const cardId = route.query.card;
  if (!cardId) return;
  router.replace({ path: route.path });

  for (const column of boardContent.value.columns) {
    const card = column.cards.find((c) => c.id === cardId);
    if (card && card.name !== "---") return openEditCardModal(column.id, card);
  }
};
watch(() => route.query.card, openLinkedCard);

const closeEditCardModal = () => {
  editCardModalVisible.value = false;
  draggingEnabled.value = true;
  emitter.emit("columnDraggingOn");
};

const moveActiveCard = (columnId: string) => {
  const { card } = currentlyActiveCardInfo;
  if (!card?.id) return;
  const { id } = boardContent.value;
  boardsStore.moveCard(id, id, activeCardColumnId.value, columnId, card.id);
  currentlyActiveCardInfo.columnId = columnId;
};

const duplicateActiveCard = () => {
  const { card } = currentlyActiveCardInfo;
  if (!card) return;
  board.duplicateCard(activeCardColumnId.value, card.id);
  showMessage(t("components.kanban.card.duplicatedCard", { cardName: card.name }));
};

const deleteActiveCard = () => {
  const { card } = currentlyActiveCardInfo;
  const columnId = activeCardColumnId.value;
  closeEditCardModal();
  removeCard(columnId, card?.id);
};

/**
 * Deleting. Everything here can be undone until the message goes away.
 */

const { show: showMessage, showLater } = useToast();

// The board ID is fixed at deletion, so Undo still works after opening another board
const offerUndo = (message: string, restore: () => boolean) => {
  showMessage(message, {
    label: t("components.toast.undo"),
    run: () => {
      if (!restore()) showMessage(t("components.toast.restoreFailed"));
    },
  });
};

const removeCard = (columnId: string, cardId: string | undefined) => {
  const boardId = boardContent.value.id;
  const removed = board.deleteCard(columnId, cardId);
  if (!removed[0]) return;

  const { name } = removed[0].card;
  offerUndo(
    name === "---"
      ? t("components.kanban.card.deletedDivider")
      : t("components.kanban.card.deletedCard", { cardName: name }),
    () => boardsStore.restoreCards(boardId, columnId, removed)
  );
};

const removeAllColumnCards = async (columnId: string) => {
  const boardId = boardContent.value.id;
  const column = boardContent.value.columns.find((c) => c.id === columnId);
  if (!column) return;

  const count = column.cards.filter((card) => !isDivider(card)).length;
  const hidden = count - filter.visible(column.cards).filter((card) => !isDivider(card)).length;
  emitter.emit("openModalWithCustomDescription", {
    description:
      hidden > 0
        ? t("components.kanban.card.deleteAllColumnCardsHidden", { columnName: column.title, count, hidden }, hidden)
        : t("components.kanban.card.deleteAllColumnCardsConfirmation", { columnName: column.title }),
  });

  const { isCanceled } = await allColumnCardsRemoveDialog.reveal();
  if (isCanceled) return;

  const removed = board.deleteAllColumnCards(columnId);
  offerUndo(t("components.kanban.card.deletedAllCards", { columnName: column.title }), () =>
    boardsStore.restoreCards(boardId, columnId, removed)
  );
};

const removeComment = (columnId: string, cardId: string | undefined, commentId: string) => {
  const target = activeCard();
  const removed = board.deleteCardComment(columnId, cardId, commentId);
  if (!removed || !cardId) return;

  const count = removed.attachments.length;
  offerUndo(
    count > 0
      ? t("components.attachments.commentDeletedWithFiles", { count }, count)
      : t("components.attachments.commentDeleted"),
    () => {
      const place = placeOf(target);
      return !!place && boardsStore.restoreComment(place.boardId, cardId, removed);
    }
  );
};

const removeColumn = async (columnId: string) => {
  const boardId = boardContent.value.id;
  const column = boardContent.value.columns.find((c) => c.id === columnId);
  if (!column) return;

  if (column.cards.length > 0) {
    emitter.emit("openModalWithCustomDescription", {
      description: t("components.kanban.column.deleteColumnConfirmation", {
        columnName: column.title,
      }),
    });

    const { isCanceled } = await columnRemoveDialog.reveal();
    if (isCanceled) return;
  }

  const removed = board.removeColumn(columnId);
  if (!removed) return;
  offerUndo(t("components.kanban.column.deletedColumn", { columnName: column.title }), () =>
    boardsStore.restoreColumn(boardId, removed)
  );
};

/**
 * Attachments. The board and card are fixed when a copy starts, so it finishes even if the card is closed.
 */

const { copies, storeAll, dismiss: dismissCopy } = useFileCopies();
const activeCard = () => {
  const { id, number } = currentlyActiveCardInfo.card!;
  return { boardId: boardContent.value.id, cardId: id!, number };
};

/** Where a card is now, or null when it is gone. It can have moved to another board, where its number finds it. */
const placeOf = ({ boardId, cardId, number }: ReturnType<typeof activeCard>) => {
  const column = boardsStore.boardById(boardId)?.columns.find(({ cards }) => cards.some(({ id }) => id === cardId));
  if (column) return { boardId, columnId: column.id };
  const found = number === undefined ? null : boardsStore.cardByNumber(number);
  // Saved data can hold two cards with one number
  return found?.card.id === cardId ? { boardId: found.board.id, columnId: found.column.id } : null;
};

/** What went wrong, one sentence per reason, naming the files. */
const failureMessages = (failed: FailedCopy[]) =>
  (["folder", "diskFull", "missing", "unreadable"] as const).flatMap((reason) => {
    const names = failed.filter((failure) => failure.reason === reason).map(({ source }) => sourceName(source));
    return names.length > 0 ? [t(`components.attachments.failedNamed.${reason}`, { names: names.join(", ") })] : [];
  });

const attachFiles = async (sources: FileSource[]) => {
  const target = activeCard();
  const { cardId } = target;
  const start = Date.now();
  const names: string[] = [];
  const add = (file: StoredFile, index: number) => {
    // The newest is listed first, so a millisecond each keeps them in the order I chose, whichever finishes first
    const by = { addedBy: "user" as const, createdAt: new Date(start - index) };
    const place = placeOf(target);
    if (!place) return false;
    const [added] = boardsStore.addAttachments(place.boardId, cardId, [{ kind: "file", ...file }], by);
    if (added) names.push(added.name);
    return !!added;
  };

  // The card can be deleted while its files are copied, and brought back with Undo
  const homeless: [file: StoredFile, index: number][] = [];
  const { failed } = await storeAll(sources, cardId, {
    onStored: (file, index) => {
      if (!add(file, index)) homeless.push([file, index]);
    },
  });
  await Promise.all(homeless.filter(([file, index]) => !add(file, index)).map(([{ fileId }]) => discardFile(fileId)));

  // The message names the folders, so they need no row
  for (const copy of copies.value.filter(({ owner, reason }) => owner === cardId && reason === "folder")) dismissCopy(copy.key);
  const messages = failureMessages(failed);
  if (names.length === 1) messages.push(t("components.attachments.attached", { name: names[0]! }));
  if (names.length > 1) messages.push(t("components.attachments.attachedMany", { count: names.length }, names.length));
  if (messages.length > 0) showLater(messages.join(". "));
};

/** Adds a comment and its files together, or not at all. */
const addComment = async (text: string, sources: FileSource[], done: CommentDone) => {
  const target = activeCard();
  const { cardId } = target;
  const { stored, failed, cancelled } = await storeAll(sources, cardId, { showFailures: false });
  const discardAll = () => Promise.all(stored.map(({ fileId }) => discardFile(fileId)));

  const place = placeOf(target);
  if (!place) {
    await discardAll();
    showLater(t("components.attachments.commentNotAdded"));
    return;
  }

  if (failed.length > 0 || cancelled.length > 0) {
    await discardAll();
    if (!done({ failed, cancelled })) {
      showLater([t("components.attachments.commentNotAdded"), ...failureMessages(failed)].join(". "));
    }
    return;
  }
  const attachments = stored.map((file) => ({ kind: "file" as const, ...file }));
  boardsStore.addComment(place.boardId, place.columnId, cardId, { author: "user", text, attachments });
  done({ failed, cancelled });
};

const attachLink = (url: string, name: string) => {
  const { boardId, cardId } = activeCard();
  boardsStore.addAttachments(boardId, cardId, [{ kind: "link", url, name }], { addedBy: "user" });
};

const renameAttachment = (id: string, name: string) => {
  const { boardId, cardId } = activeCard();
  boardsStore.renameAttachment(boardId, cardId, id, name);
};

const setCover = (id: string | null) => {
  const { boardId, cardId } = activeCard();
  boardsStore.setCover(boardId, cardId, id);
};

const removeAttachment = (id: string) => {
  const target = activeCard();
  const { boardId, cardId } = target;
  const removed = boardsStore.removeAttachment(boardId, cardId, id);
  if (!removed) return;
  offerUndo(t("components.attachments.removed", { name: removed.attachment.name }), () => {
    const place = placeOf(target);
    return !!place && boardsStore.restoreAttachment(place.boardId, cardId, removed);
  });
};

const locateAttachment = async (id: string) => {
  const target = activeCard();
  const { cardId } = target;
  const path = await openDialog({ multiple: false });
  if (!path) return;
  const { stored: [file], failed } = await storeAll([{ path }], cardId);
  const place = placeOf(target);
  if (file && place && boardsStore.replaceAttachmentFile(place.boardId, cardId, id, file)) return;

  if (file) await discardFile(file.fileId); // the attachment is gone
  if (failed.length > 0) showLater(failureMessages(failed).join(". "));
};

// Agents can attach files that run something, so opening one asks first. The question gives
// the file's real name, as the agent chooses the one shown
const attachmentToOpen = ref<Events["confirmOpenAttachment"] | null>(null);
const askToOpen = (request: Events["confirmOpenAttachment"]) => {
  const agent = agentDisplayName(request.attachment.agentName) ?? t("modals.editCard.commentAuthorAgent");
  emitter.emit("openModalWithCustomDescription", { description: t("components.attachments.openRisky", { agent }) });
  attachmentToOpen.value = request;
};

/**
 * Utility methods for altering board (delete, export, etc.)
 */

const renameBoardModal = (id: string | undefined) => {
  if (id == undefined)
    return console.error("Undefined board to rename, this should not happen!");

  const selectedBoard = boardsStore.boards.find((b) => b.id === id);
  if (selectedBoard == null) {
    return console.error("Could not find board with id: ", id);
  }

  emitter.emit("openBoardRenameModal", { board: selectedBoard });
  renameBoardModalVisible.value = true;
};

const duplicateBoard = () => {
  board.duplicate();

  router.push("/");
};

const deleteBoardModal = (id: string | undefined) => {
  if (id == undefined)
    return console.error("Undefined board to delete, this should not happen!");

  const selectedBoard = boardsStore.boards.find((b) => b.id === id);
  if (selectedBoard == null) {
    return console.error("Could not find board with id: ", id);
  }

  emitter.emit("openBoardDeleteModal", {
    description: t("pages.kanban.deleteBoardConfirmation", {
      boardName: selectedBoard.title,
    }),
    id: id,
  });
  deleteBoardModalVisible.value = true;
};

const deleteBoard = async (boardId: string | undefined) => {
  if (!deleteBoardModalVisible.value) return;
  if (!boardId) return;

  // Remove board pin before deleting
  if (board.isPinned.value) {
    board.togglePin();
  }

  boardsStore.removeBoard(boardId);

  router.push("/");
};

const newBoardTitle = ref("");

const startBoardTitleEditing = () => {
  newBoardTitle.value = boardContent.value.title;
  boardTitleEditing.value = true;
};

const saveBoardTitle = () => {
  if (!boardTitleEditing.value) return;
  boardTitleEditing.value = false;
  if (/\S/.test(newBoardTitle.value)) board.renameBoard(newBoardTitle.value);
};

useCommands(() => {
  if (!boardContent.value) return [];
  return [
    {
      id: "add-column",
      name: t("pages.kanban.addColumn"),
      icon: PhPlus,
      run: async () => {
        board.addColumn();
        await nextTick();
        scrollView();
      },
    },
    { id: "rename", name: t("modals.renameBoard.title"), icon: PhPencilSimple, run: () => renameBoardModal(boardContent.value?.id) },
    { id: "tags", name: t("pages.kanban.editTags"), icon: PhTag, run: () => (editTagModalVisible.value = true) },
    { id: "journey-setup", name: t("pages.kanban.journeySetup"), icon: PhPath, run: () => (journeySetupVisible.value = true) },
    { id: "background", name: t("pages.kanban.changeBackground"), icon: PhImage, run: () => (showCustomBgModal.value = true) },
    {
      id: "pin",
      name: t(board.isPinned.value ? "pages.kanban.unpinBoardAction" : "pages.kanban.pinBoardAction"),
      icon: PhPushPin,
      run: toggleBoardPin,
    },
    { id: "export", name: t("pages.kanban.exportBoardAction"), icon: PhExport, run: () => exportBoard(boardContent.value, t, locale.value) },
  ];
});

const toggleBoardPin = () => {
  board.togglePin();
};

const noMatches = computed(() => filter.isOn.value && filter.shownCount.value === 0 && !filter.isSuggesting.value);

const getGhostParent = () => {
  return document.getElementById("kanban-cols-container");
};
</script>

<style scoped>
/* The drag library lays columns out as a table, which ignores the height limit */
.columns.smooth-dnd-container.horizontal {
  display: flex;
  z-index: 1;
  align-items: flex-start;
  gap: 12px;
  height: 100%;
}

.columns.smooth-dnd-container.horizontal > :deep(.smooth-dnd-draggable-wrapper) {
  display: block;
  flex-shrink: 0;
  height: 100%;
}

/* Columns are as tall as the window, which leaves no room below them for the message. The class is not on the drag container, which breaks when its classes change. */
.is-short .columns.smooth-dnd-container.horizontal,
.is-short .columns.smooth-dnd-container.horizontal > :deep(.smooth-dnd-draggable-wrapper) {
  height: auto;
}

.add-column {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: 8px;
  min-width: 44px;
  height: 44px;
  padding: 0 13px;
  border-radius: 12px;
  background-color: var(--surface-column);
  color: var(--text-dim);
  transition: background-color var(--motion-fast);
}

.add-column:hover {
  background-color: var(--surface-hover);
}

.board-options {
  display: grid;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background-color: var(--bg-primary);
  color: var(--text-mid);
  place-items: center;
}

.board-options:hover,
.board-options[data-state="open"] {
  background-color: var(--surface-hover);
  color: var(--text);
}

.bg-custom {
  filter: blur(var(--blur-intensity)) brightness(var(--bg-brightness));
  transition: filter 0.5s cubic-bezier(0.17, 0.67, 0.83, 0.67);
  background-image: var(--bg-custom-image);
  background-repeat: no-repeat;
  background-size: cover;
}
</style>
