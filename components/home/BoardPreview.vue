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
  <div class="preview" aria-hidden="true">
    <div v-if="board.background" class="background" :style="cssVars" />
    <div v-if="board.columns.length > 0" class="relative flex h-full items-start gap-2">
      <div v-for="column in board.columns.slice(0, 5)" :key="column.id" class="column">
        <div class="column-name" />
        <template v-for="(card, index) in column.cards.slice(0, 5)" :key="card.id ?? index">
          <div v-if="card.name === '---'" class="divider" />
          <div v-else class="card" :class="{ 'is-tall': hasDetails(card) }" :style="{ backgroundColor: colorOf(card) }" />
        </template>
      </div>
    </div>
    <p v-else class="text-dim relative grid h-full place-items-center text-[13px]">
      <span :class="{ 'on-background': board.background }">{{ $t("pages.index.noColumns") }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { Board, Card } from "@/types/kanban-types";
import { mixHex } from "@/utils/contrast";
import { savedColorToHex } from "@/utils/tint";

const props = defineProps<{ board: Board }>();

const { cssVars, initBackgroundImage } = useBackgroundImage(toRef(props, "board"), {
  checkFileExists: false,
  mutateBoardOnMissingFile: false,
  syncBoardOnSetters: false,
  computeTitleColor: false,
});
onMounted(initBackgroundImage);

const tokens = useThemeTokens();

// Stronger than on the board, because the cards here are so small
const colorOf = (card: Card) => {
  const hex = savedColorToHex(card.color);
  return hex ? mixHex(hex, tokens.value.card, 0.4) : undefined;
};

const hasDetails = (card: Card) => !!card.tags?.length || !!card.tasks?.length || !!card.dueDate;
</script>

<style scoped>
.preview {
  position: relative;
  height: 168px;
  padding: 16px;
  overflow: hidden;
  background-color: var(--surface-column);
  /* Skips drawing tiles that are scrolled out of view */
  content-visibility: auto;
}

.background {
  position: absolute;
  inset: 0;
  background-image: var(--bg-custom-image);
  background-position: center;
  background-size: cover;
  /* The preview is about a quarter of the size of the board */
  filter: blur(calc(var(--blur-intensity) / 4)) brightness(var(--bg-brightness));
}

.on-background {
  padding: 2px 8px;
  border-radius: 6px;
  background-color: var(--bg-primary);
}

.column {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  max-width: 76px;
  padding: 6px;
  border-radius: 7px;
  background-color: var(--bg-primary);
}

.column-name {
  width: 55%;
  height: 4px;
  margin-bottom: 2px;
  border-radius: 2px;
  background-color: var(--text-dim);
  opacity: 0.55;
}

.card {
  height: 19px;
  border-radius: 4px;
  background-color: var(--surface-card);
  box-shadow: var(--shadow-card);
}

.card.is-tall {
  height: 28px;
}

.divider {
  height: 1px;
  margin: 1px 2px;
  background-color: var(--text-dim);
  opacity: 0.45;
}
</style>
