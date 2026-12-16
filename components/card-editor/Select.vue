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
  <div class="detail">
    <label :for="id">{{ label }}</label>
    <div class="relative">
      <component
        :is="icon"
        weight="bold"
        class="text-dim pointer-events-none absolute left-3 top-[11px] size-4"
        :style="{ color: iconColor }"
      />
      <select
        :id="id"
        class="field h-[38px] w-full cursor-pointer appearance-none truncate pl-9 pr-9"
        :value="value"
        @change="$emit('change', ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-3 size-3.5" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { PhCaretDown } from "@phosphor-icons/vue";

defineProps<{
  label: string;
  value: string;
  options: { value: string; label: string }[];
  icon: Component;
  iconColor?: string;
}>();

defineEmits<{ change: [value: string] }>();

const id = useId();
</script>
