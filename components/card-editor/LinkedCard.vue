<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev> -->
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

<!-- One linked card in the card editor: its number and name, which open it, and where it is. -->
<template>
  <div class="linked-card">
    <template v-if="link.deleted">
      <span class="linked-name text-dim">#{{ link.number }}</span>
      <span class="linked-place">{{ $t("modals.editCard.linkDeleted") }}</span>
    </template>
    <template v-else>
      <button type="button" class="linked-name" @click="$emit('open', link)">#{{ link.number }} {{ link.name }}</button>
      <span class="linked-place">{{ link.place }}</span>
    </template>
  </div>
</template>

<script setup lang="ts">
export type LinkedCard =
  | { number: number; deleted: true }
  | { number: number; deleted?: false; name: string; cardId: string; boardId: string; place: string };

defineProps<{ link: LinkedCard }>();
defineEmits<{ open: [link: Extract<LinkedCard, { deleted?: false }>] }>();
</script>

<style scoped>
.linked-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  padding: 4px 8px;
  border-radius: 8px;
}

.linked-name {
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

button.linked-name:hover {
  text-decoration: underline;
}

.linked-place {
  color: var(--text-mid);
  font-size: 12px;
}
</style>
