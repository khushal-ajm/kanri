<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, gitoak -->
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
  <Modal :title="$t('modals.customBackground.title')" @closeModal="$emit('closeModal')">
    <template #content>
      <button type="button" class="picture" :class="{ 'is-empty': !background }" @click="getCustomBg">
        <img v-if="background" :src="background" alt="" class="size-full object-cover">
        <span class="picture-label">
          <PhImage class="size-[18px]" />
          {{ background ? $t("modals.customBackground.imageEdit") : $t("modals.customBackground.imageAdd") }}
        </span>
      </button>

      <template v-if="background">
        <label class="slider">
          <span class="flex justify-between font-semibold">
            {{ $t("modals.customBackground.imageBlur") }}
            <span class="text-dim font-normal">{{ bgBlur }}</span>
          </span>
          <input v-model="bgBlur" max="20" min="0" type="range">
        </label>
        <label class="slider">
          <span class="flex justify-between font-semibold">
            {{ $t("modals.customBackground.brightnessTitle") }}
            <span class="text-dim font-normal">{{ bgBrightness }}%</span>
          </span>
          <input v-model="bgBrightness" max="100" min="0" type="range">
        </label>
        <button type="button" class="outline-button mt-6 h-9 px-3" @click="resetSettings()">
          {{ $t("modals.customBackground.reset") }}
        </button>
      </template>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { PhImage } from "@phosphor-icons/vue";
import { open } from "@tauri-apps/plugin-dialog";

const emit = defineEmits([
  "closeModal",
  "setBackground",
  "resetBackground",
  "setBlur",
  "setBrightness",
]);

const props = defineProps<{
  background: string;
  bgBlurProp: string;
  bgBrightnessProp: string;
}>();

const bgBlur = ref(props.bgBlurProp.replace(/[^0-9]/g, ""));
const bgBrightness = ref(props.bgBrightnessProp.replace(/[^0-9]/g, ""));

const bgBlurDebounced = refDebounced(bgBlur);
const bgBrightnessDebounced = refDebounced(bgBrightness);

watch(bgBlurDebounced, (newVal, oldVal) => {
  if (newVal != oldVal) {
    emit("setBlur", `${newVal}px`);
  }
});

watch(bgBrightnessDebounced, (newVal, oldVal) => {
  if (newVal != oldVal) {
    emit("setBrightness", `${newVal}%`);
  }
});

const resetSettings = () => {
  bgBlur.value = "8";
  bgBrightness.value = "100";

  emit("setBlur", "8px");
  emit("setBrightness", "100%");
  emit("resetBackground");
};

const getCustomBg = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["png", "jpeg", "jpg"],
        name: "Image",
      },
    ],
    multiple: false,
  });
  if (selected == null) return;

  emit("setBackground", selected);
};
</script>

<style scoped>
.picture {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 16 / 8;
  overflow: hidden;
  border-radius: 12px;
}

.picture.is-empty {
  border: 1.5px dashed var(--text-dim);
}

.picture.is-empty:hover {
  background-color: var(--menu-hover);
}

.picture-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-mid);
  font-weight: 550;
}

.picture:not(.is-empty) .picture-label {
  inset: auto 10px 10px auto;
  padding: 6px 12px;
  border-radius: 8px;
  background-color: var(--surface-card);
  color: var(--text);
}

.slider {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 18px;
}

.slider input {
  width: 100%;
  accent-color: var(--accent);
}
</style>
