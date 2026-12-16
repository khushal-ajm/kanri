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
  <Modal :title="$t('modals.newBoard.title')" panel-class="modal-default w-[35rem]" @closeModal="$emit('closeModal')">
    <template #content>
      <NewBoardForm @created="$emit('closeModal')">
        <template #actions>
          <button class="quiet-button h-10 px-3" type="button" @click="$emit('closeModal')">
            {{ $t("general.cancelAction") }}
          </button>
        </template>
      </NewBoardForm>
    </template>
  </Modal>
</template>

<script setup lang="ts">
defineEmits<{
  (e: "closeModal"): void;
}>();
</script>
