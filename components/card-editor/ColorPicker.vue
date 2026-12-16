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
  <div class="flex flex-wrap gap-1.5" role="group" :aria-label="$t('modals.editCard.colorTitle')">
    <button
      v-for="option in COLORS"
      :key="option.name"
      type="button"
      class="swatch"
      :class="{ 'is-selected': option.hex ? color === option.value : !selectedHex }"
      :style="{ backgroundColor: option.hex ?? 'var(--surface-card)' }"
      :aria-label="$t(`modals.editCard.colors.${option.name}`)"
      :aria-pressed="option.hex ? color === option.value : !selectedHex"
      :title="$t(`modals.editCard.colors.${option.name}`)"
      @click="$emit('update', option.value)"
    />
    <label
      class="swatch"
      :class="isCustom ? 'is-selected' : 'is-empty'"
      :style="{ backgroundColor: isCustom ? color : undefined }"
      :title="$t('modals.editCard.colors.custom')"
    >
      <PhPlus v-if="!isCustom" class="size-3.5" />
      <input
        type="color"
        :aria-label="$t('modals.editCard.colors.custom')"
        :value="selectedHex ?? '#888888'"
        @input="$emit('update', ($event.target as HTMLInputElement).value)"
      >
    </label>
  </div>
  <HexColorInput
    v-if="isCustom"
    class="hex-field"
    :aria-label="$t('modals.editCard.colorCode')"
    :model-value="color!"
    @update:model-value="setCode"
  />
</template>

<script setup lang="ts">
import { CARD_COLORS, savedColorToHex } from "@/utils/tint";
import { PhPlus } from "@phosphor-icons/vue";

const props = defineProps<{ color: string | undefined }>();
const emit = defineEmits<{ update: [color: string] }>();

const COLORS: { name: string; value: string; hex?: string }[] = [
  { name: "none", value: "bg-elevation-2" },
  ...Object.entries(CARD_COLORS).map(([value, hex]) => ({
    name: value.split("-")[1]!,
    value,
    hex,
  })),
];

const selectedHex = computed(() => savedColorToHex(props.color));
const isCustom = computed(() => !!props.color?.startsWith("#"));

// Ignore the code while it is only partly typed
const setCode = (code: string) => {
  if (/^#[0-9a-f]{6}$/i.test(code)) emit("update", code);
};
</script>

<style scoped>
.swatch {
  position: relative;
  display: grid;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgb(128 128 128 / 35%);
  cursor: pointer;
  place-items: center;
}

.swatch.is-selected {
  box-shadow:
    0 0 0 2px var(--bg-primary),
    0 0 0 4px var(--accent),
    inset 0 0 0 1px rgb(128 128 128 / 35%);
}

.swatch.is-empty {
  border: 1px dashed var(--text-dim);
  box-shadow: none;
  color: var(--text-mid);
}

.swatch:focus-within {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.swatch input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.hex-field {
  align-self: flex-start;
  height: 32px;
  border: 1px solid var(--border);
  background-color: var(--surface-card);
}
</style>
