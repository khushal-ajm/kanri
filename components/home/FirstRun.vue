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
  <main class="flex min-h-full items-stretch">
    <div class="flex min-w-0 flex-[1_1_480px] flex-col justify-center gap-6 px-14 py-12">
      <div>
        <h1 class="mb-2 text-[34px] font-semibold leading-10 tracking-tight">
          {{ $t("pages.index.firstRunHeading") }}
        </h1>
        <p class="text-dim-2 max-w-[400px] text-base">{{ $t("pages.index.firstRunText") }}</p>
      </div>
      <NewBoardForm ref="form" class="max-w-[520px]" />
      <p class="text-dim">
        {{ $t("pages.index.importPrompt") }}
        <NuxtLink to="/import" class="import-link">{{ $t("pages.index.importLink") }}</NuxtLink>
      </p>
    </div>

    <div class="illustration" aria-hidden="true">
      <div v-for="(cards, index) in ILLUSTRATION" :key="index" class="column">
        <div class="name" />
        <div
          v-for="([height, width, color], cardIndex) in cards"
          :key="cardIndex"
          class="card"
          :style="{ height: `${height}px`, backgroundColor: color && cardColors(color, tokens).background }"
        >
          <div :style="{ width: `${width}%` }" />
        </div>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { cardColors } from "@/utils/tint";

const tokens = useThemeTokens();

/** Height, width of the line of text in percent, and colour of each card. */
const ILLUSTRATION: [number, number, string?][][] = [
  [[58, 78], [84, 62, "bg-yellow-600"], [58, 70], [58, 48]],
  [[84, 70, "bg-blue-600"], [58, 55]],
  [[58, 64], [58, 80], [58, 42]],
];

const form = ref<{ $el: HTMLElement } | null>(null);
onMounted(() => form.value?.$el.querySelector<HTMLElement>("[data-autofocus]")?.focus());
</script>

<style scoped>
.import-link {
  color: var(--accent-ink);
  font-weight: 550;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.illustration {
  display: flex;
  flex: 1 1 480px;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 64px 0 0 56px;
  overflow: hidden;
  background-color: var(--accent);
}

.column {
  display: flex;
  flex: none;
  flex-direction: column;
  align-self: flex-start;
  gap: 10px;
  width: 198px;
  margin-top: 12vh;
  padding: 12px;
  border-radius: 12px;
  background-color: var(--surface-column);
}

.name {
  width: 40%;
  height: 8px;
  margin: 4px 2px;
  border-radius: 4px;
  background-color: var(--text);
  opacity: 0.5;
}

.card {
  padding: 12px;
  border-radius: 9px;
  background-color: var(--surface-card);
}

.card > div {
  height: 6px;
  border-radius: 3px;
  background-color: var(--text);
  opacity: 0.28;
}

@media (max-width: 1099px) {
  .illustration {
    display: none;
  }
}
</style>
