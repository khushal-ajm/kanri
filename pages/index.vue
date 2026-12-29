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
  <div class="h-full">
    <HomeFirstRun v-if="firstRun" />
    <main v-else class="px-10 pb-10 pt-8">
      <ModalRenameBoard
        :open="renameBoardModalVisible"
        @closeModal="renameBoardModalVisible = false"
        @renameBoard="boardsStore.renameBoard"
      />
      <ModalConfirmation
        :open="deleteBoardModalVisible"
        :close-button-text="$t('general.cancelAction')"
        :confirm-button-text="$t('general.deleteAction')"
        :title="$t('pages.index.deleteActionConfirmationHeading')"
        @closeModal="deleteBoardModalVisible = false"
        @confirmAction="(id) => id && boardsStore.removeBoard(id)"
      />

      <header class="mb-6 flex flex-wrap items-center gap-2.5">
        <h1 class="flex-1 text-[28px] font-semibold tracking-tight">{{ $t("pages.index.heading") }}</h1>

        <label class="field search-field">
          <PhMagnifyingGlass class="text-dim size-4 shrink-0" />
          <input
            v-model="search"
            class="min-w-0 flex-1 bg-transparent"
            :aria-label="$t('pages.index.searchBoards')"
            :placeholder="$t('pages.index.searchBoards')"
            type="text"
            @keydown.esc="search = ''"
          >
          <button
            v-if="search"
            type="button"
            class="icon-button -mr-1.5 size-7"
            :aria-label="$t('pages.index.clearSearch')"
            @click="search = ''"
          >
            <PhX class="size-4" />
          </button>
        </label>

        <Dropdown align="end">
          <template #trigger>
            <button type="button" class="field sort-button">
              <PhSortAscending class="size-4" />
              {{ sortLabel }}
              <PhCaretDown class="size-3.5" />
            </button>
          </template>
          <template #content>
            <DropdownMenuRadioGroup :model-value="boardSortingOption" @update:model-value="setSorting">
              <DropdownMenuRadioItem v-for="(label, value) in SORTING" :key="value" :value="value" class="menu-item">
                <span class="size-[17px]"><DropdownMenuItemIndicator><PhCheck /></DropdownMenuItemIndicator></span>
                {{ $t(label) }}
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <div class="menu-separator" />
            <DropdownMenuCheckboxItem
              :checked="reverseSorting"
              class="menu-item"
              @update:checked="settings.setReverseSorting"
            >
              <span class="size-[17px]"><DropdownMenuItemIndicator><PhCheck /></DropdownMenuItemIndicator></span>
              {{ $t("pages.index.reversedSortOrder") }}
            </DropdownMenuCheckboxItem>
          </template>
        </Dropdown>
      </header>

      <p v-if="visibleBoards.length === 0" class="text-dim-2 text-base" role="status">
        {{ $t("pages.index.noResults", { search: search.trim() }) }}
      </p>

      <TransitionGroup v-else name="tiles" tag="div" class="grid-of-boards">
        <HomeBoardTile
          v-for="board in visibleBoards"
          :key="board.id"
          :board="board"
          :pinned="boardsStore.isPinned(board.id)"
          @rename="renameBoard(board)"
          @toggle-pin="boardsStore.togglePin(board.id)"
          @duplicate="duplicateBoard(board)"
          @export="exportBoard(board, t, locale)"
          @delete="deleteBoard(board)"
        />
        <button v-if="!search.trim()" key="new-board" type="button" class="new-tile" @click="showNewBoardModal = true">
          <PhPlus class="size-[22px]" />
          {{ $t("components.sidebar.newBoard") }}
        </button>
      </TransitionGroup>
    </main>

    <ModalChangelog :open="changelogModalVisible" @closeModal="changelogModalVisible = false" />
  </div>
</template>

<script setup lang="ts">
import type { Board } from "@/types/kanban-types";
import { listBoards } from "@/utils/boardList";
import emitter from "@/utils/emitter";
import { exportBoard } from "@/utils/exportBoard";
import { PhCaretDown, PhCheck, PhMagnifyingGlass, PhPlus, PhSortAscending, PhX } from "@phosphor-icons/vue";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItemIndicator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "radix-vue";

const { t, locale } = useI18n();
const layout = useLayoutStore();
const settings = useSettingsStore();
const boardsStore = useBoardsStore();

const { showNewBoardModal } = storeToRefs(layout);
const { boards } = storeToRefs(boardsStore);
const { boardSortingOption, reverseSorting } = storeToRefs(settings);

// Stays on until the page is left, so the list does not flash while a first board opens
const firstRun = ref(boards.value.length === 0);
watch(
  () => boards.value.length,
  (count) => {
    if (count === 0) firstRun.value = true;
  }
);

const changelogModalVisible = ref(false);
onMounted(async () => {
  changelogModalVisible.value = await layout.shouldDisplayChangelog();
});

/* Search and sorting */

const search = ref("");
const visibleBoards = computed(() =>
  listBoards(boards.value, search.value, boardSortingOption.value, reverseSorting.value)
);

const SORTING = {
  alphabetical: "pages.index.sortAlphabetically",
  createdAt: "pages.index.sortByCreationDate",
  lastEdited: "pages.index.sortByLastEdited",
};

const setSorting = (option: string) => settings.setBoardSortingOption(option as keyof typeof SORTING);

const sortLabel = computed(() =>
  t(`pages.index.order.${boardSortingOption.value}${reverseSorting.value ? "Reversed" : ""}`)
);

/* Board menu */

const { show: showMessage } = useToast();

const renameBoardModalVisible = ref(false);
const renameBoard = (board: Board) => {
  emitter.emit("openBoardRenameModal", { board });
  renameBoardModalVisible.value = true;
};

const duplicateBoard = (board: Board) => {
  boardsStore.duplicateBoard(board.id);
  showMessage(t("pages.index.duplicatedBoard", { boardName: board.title }));
};

const deleteBoardModalVisible = ref(false);
const deleteBoard = (board: Board) => {
  emitter.emit("openBoardDeleteModal", {
    description: t("pages.index.deleteActionConfirmationText", { boardName: board.title }),
    id: board.id,
  });
  deleteBoardModalVisible.value = true;
};
</script>

<style scoped>
.search-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 240px;
  height: 38px;
  padding: 0 12px;
}

.search-field:focus-within {
  border-color: var(--accent);
}

.search-field input:focus-visible {
  outline: none;
}

.search-field input::placeholder {
  color: var(--text-dim);
}

.sort-button {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 12px;
  color: var(--text-mid);
}

.sort-button:hover {
  background-color: var(--menu-hover);
}

.grid-of-boards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  gap: 20px;
}

.new-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 234px;
  border: 1.5px dashed var(--text-dim);
  border-radius: 14px;
  color: var(--text-mid);
  font-weight: 550;
  transition: background-color var(--motion-fast);
}

.new-tile:hover {
  background-color: var(--surface-hover);
}

.tiles-move,
.tiles-enter-active {
  transition:
    opacity var(--motion-medium) ease,
    transform var(--motion-medium) ease;
}

.tiles-enter-from {
  opacity: 0;
}

.tiles-leave-active {
  display: none;
}
</style>
