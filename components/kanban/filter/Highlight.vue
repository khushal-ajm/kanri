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
  <template v-for="(part, index) in parts" :key="index"><mark v-if="part.isMatch">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
</template>

<script setup lang="ts">
import { highlightParts } from "@/utils/cardFilter";

const props = defineProps<{ text: string; terms: string[] }>();

const parts = computed(() => highlightParts(props.text, props.terms));
</script>

<style scoped>
mark {
  border-radius: 3px;
  background-color: color-mix(in srgb, #eab308 45%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, #eab308 45%, transparent);
  color: inherit;
}
</style>
