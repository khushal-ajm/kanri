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
  <form v-if="isEditing" class="flex flex-wrap items-center gap-2" @submit.prevent="save" @keydown.esc.stop.prevent="close">
    <label :for="id">{{ $t("pages.journey.finishedOnLabel") }}</label>
    <input :id="id" ref="field" v-model="value" class="field h-9 px-3" type="datetime-local" :max="latest" required>
    <button type="submit" class="primary-button h-9 px-4" :disabled="!isValid">{{ $t("general.saveAction") }}</button>
    <button type="button" class="outline-button h-9 px-4" @click="close">{{ $t("general.cancelAction") }}</button>
  </form>
  <div v-else class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <p>
      {{
        finishedAt
          ? $t("pages.journey.finishedOn", { date: formatDateTime(finishedAt, locale) })
          : $t("pages.journey.finishedUndated")
      }}
    </p>
    <button ref="editButton" type="button" class="outline-button h-8 px-2.5 text-[13px]" @click="edit">
      {{ $t(finishedAt ? "pages.journey.editDate" : "pages.journey.setDate") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { formatDateTime, toDateTimeInput } from "@/utils/dueDate";

const props = defineProps<{ finishedAt?: Date | string }>();
const emit = defineEmits<{ update: [finishedAt: Date] }>();

const id = useId();
const { locale } = useI18n();

const isEditing = ref(false);
const value = ref("");
const latest = ref("");
const field = ref<HTMLElement | null>(null);
const editButton = ref<HTMLElement | null>(null);

// Both are local times in the same form, so they compare as text
const isValid = computed(() => value.value !== "" && value.value <= latest.value);

const edit = async () => {
  latest.value = toDateTimeInput(new Date());
  value.value = toDateTimeInput(props.finishedAt ?? new Date());
  isEditing.value = true;
  await nextTick();
  field.value?.focus();
};

const close = async () => {
  isEditing.value = false;
  await nextTick();
  editButton.value?.focus();
};

const save = () => {
  if (!isValid.value) return;
  emit("update", new Date(value.value));
  close();
};
</script>
