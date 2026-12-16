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
  <span
    class="max-w-full truncate rounded-md px-[0.55em] text-[0.86em] font-semibold leading-[1.65]"
    :style="{ backgroundColor: colors.background, color: colors.text }"
  >
    {{ tag.text }}
  </span>
</template>

<script setup lang="ts">
import type { Tag } from "~/types/kanban-types";
import { tagColors } from "@/utils/tint";

const props = defineProps<{
  tag: Tag;
  surface?: string;
}>();

const tokens = useThemeTokens();
const colors = computed(() => tagColors(props.tag.color, tokens.value, props.surface));
</script>
