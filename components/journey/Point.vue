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

<template>
  <li class="flex items-start gap-1 border-b py-[7px]" :style="{ borderColor: 'var(--border)' }">
    <input
      v-if="isEditing"
      ref="field"
      v-model="text"
      class="field h-9 min-w-0 flex-1 px-3"
      type="text"
      maxlength="1000"
      :aria-label="$t('pages.journey.pointText')"
      :spellcheck="!settings.disableSpellcheck"
      @blur="save"
      @keydown.enter.prevent="close"
      @keydown.esc.stop.prevent="cancel"
    >
    <template v-else>
      <label class="flex min-w-0 flex-1 cursor-pointer gap-[11px] py-1 leading-5 [overflow-wrap:anywhere]">
        <input type="checkbox" class="checkbox mt-px" :checked="point.finished" @change="$emit('toggle')">
        <span :class="{ 'text-dim line-through': point.finished }">{{ point.text }}</span>
      </label>
      <button
        ref="editButton"
        type="button"
        class="icon-button size-7"
        :aria-label="$t('pages.journey.editPoint', { text: point.text })"
        @click="edit"
      >
        <PhPencilSimple class="size-4" />
      </button>
      <button
        type="button"
        class="icon-button size-7"
        :aria-label="$t('pages.journey.removePoint', { text: point.text })"
        @click="$emit('remove')"
      >
        <PhX class="size-4" />
      </button>
    </template>
  </li>
</template>

<script setup lang="ts">
import type { JourneyPoint } from "@/types/kanban-types";
import { PhPencilSimple, PhX } from "@phosphor-icons/vue";

const props = defineProps<{ point: JourneyPoint }>();
const emit = defineEmits<{ toggle: []; rename: [text: string]; remove: [] }>();

const settings = useSettingsStore();

const isEditing = ref(false);
const text = ref("");
const field = ref<HTMLElement | null>(null);
const editButton = ref<HTMLElement | null>(null);

const edit = async () => {
  text.value = props.point.text;
  isEditing.value = true;
  await nextTick();
  field.value?.focus();
};

const save = () => {
  if (!isEditing.value) return;
  isEditing.value = false;
  const name = text.value.trim();
  if (name && name !== props.point.text) emit("rename", name);
};

const close = async () => {
  save();
  await nextTick();
  editButton.value?.focus();
};

const cancel = () => {
  text.value = props.point.text;
  close();
};
</script>
