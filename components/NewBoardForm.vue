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
  <form class="flex flex-col gap-5" @submit.prevent="submit">
    <div class="flex flex-col gap-1.5">
      <label class="font-semibold" :for="`${id}-name`">{{ $t("modals.newBoard.name") }}</label>
      <input
        :id="`${id}-name`"
        v-model="title"
        data-autofocus
        class="field h-11 px-3"
        maxlength="500"
        :placeholder="$t('modals.newBoard.placeholder')"
        type="text"
        :aria-invalid="showError"
        :aria-describedby="showError ? `${id}-error` : undefined"
        @input="showError = false"
      >
      <p v-if="showError" :id="`${id}-error`" class="text-danger text-sm">
        {{ $t("modals.newBoard.boardNameEmptyError") }}
      </p>
    </div>

    <fieldset v-if="!withExamples" class="flex flex-col gap-1.5">
      <legend class="mb-1.5 font-semibold">{{ $t("modals.newBoard.columns") }}</legend>
      <div class="flex flex-wrap gap-2">
        <div v-for="(column, index) in columns" :key="column.id" class="relative w-[136px]">
          <input
            v-model="column.title"
            class="field h-10 w-full pl-3 pr-9"
            type="text"
            :aria-label="$t('modals.newBoard.columnName', { number: index + 1 })"
          >
          <button
            type="button"
            class="icon-button absolute right-1 top-1 size-8"
            :aria-label="$t('modals.newBoard.removeColumn', { columnName: column.title })"
            @click="columns.splice(index, 1)"
          >
            <PhX class="size-4" />
          </button>
        </div>
        <button
          type="button"
          class="icon-button border-elevation-3 size-10 border"
          :aria-label="$t('modals.newBoard.addColumn')"
          @click="addColumn"
        >
          <PhPlus class="size-4" />
        </button>
      </div>
    </fieldset>

    <label class="text-dim-2 flex w-fit cursor-pointer items-center gap-2.5">
      <input v-model="withExamples" class="checkbox" type="checkbox">
      {{ $t("modals.newBoard.exampleColumns") }}
    </label>

    <div class="flex items-center gap-3">
      <button class="primary-button h-10 px-5" type="submit">
        {{ $t("modals.newBoard.createBoardAction") }}
      </button>
      <slot name="actions" />
    </div>
  </form>
</template>

<script setup lang="ts">
import type { Column } from "@/types/kanban-types";
import { exampleColumns } from "@/utils/exampleData";
import { generateUniqueID } from "@/utils/idGenerator";
import { PhPlus, PhX } from "@phosphor-icons/vue";

const emit = defineEmits<{ created: [] }>();

const id = useId();
const router = useRouter();
const boardsStore = useBoardsStore();

const { t } = useI18n();

const title = ref("");
const showError = ref(false);
const withExamples = ref(false);
const columns = ref<Column[]>(
  exampleColumns.map((column) => ({ id: generateUniqueID(), title: column.title, cards: [] }))
);

const addColumn = () => {
  columns.value.push({
    id: generateUniqueID(),
    title: t("modals.newBoard.newColumn"),
    cards: [],
  });
};

// Every board needs its own cards and IDs, so never hand out the shared example
const copyExampleColumns = (): Column[] =>
  exampleColumns.map((column) => ({
    id: generateUniqueID(),
    title: column.title,
    cards: column.cards.map((card) => ({ ...card, id: generateUniqueID() })),
  }));

const submit = async () => {
  if (!title.value.trim()) {
    showError.value = true;
    return;
  }
  const boardId = boardsStore.createBoard(
    title.value.trim(),
    withExamples.value ? copyExampleColumns() : columns.value
  );
  emit("created");
  await router.push(`/kanban/${boardId}`);
};
</script>
