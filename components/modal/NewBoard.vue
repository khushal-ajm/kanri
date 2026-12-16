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
  <Modal :label="$t('modals.newBoard.title')" :blur-background="false" @closeModal="$emit('closeModal')">
    <template #content>
      <div class="w-[32rem] max-w-full">
        <h1 class="mb-5 text-2xl font-semibold">{{ $t("modals.newBoard.title") }}</h1>
        <NewBoardForm @create="createBoard">
          <template #actions>
            <button class="quiet-button h-10 px-3" type="button" @click="$emit('closeModal')">
              {{ $t("general.cancelAction") }}
            </button>
          </template>
        </NewBoardForm>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Column } from "@/types/kanban-types";

const emit = defineEmits<{
  (e: "closeModal"): void;
}>();

const router = useRouter();
const boardsStore = useBoardsStore();

const createBoard = async (title: string, columns: Column[]) => {
  const id = boardsStore.createBoard(title, columns);
  emit("closeModal");
  await router.push(`/kanban/${id}`);
};
</script>
