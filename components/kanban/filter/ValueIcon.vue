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
  <span v-if="field === 'tag'" class="size-2.5 shrink-0 rounded-[3px]" :style="{ backgroundColor: tagColor }" aria-hidden="true" />
  <component :is="look.icon" v-else-if="look" :weight="look.color ? 'bold' : 'regular'" class="size-4 shrink-0" :style="{ color: look.color }" aria-hidden="true" />
</template>

<script setup lang="ts">
import type { Component } from "vue";
import type { Tag } from "@/types/kanban-types";
import { CARD_PRIORITIES, CARD_TYPES } from "@/utils/cardFields";
import { NONE, tagKey, type FilterField } from "@/utils/cardFilter";
import { ensureReadable } from "@/utils/contrast";
import { savedColorToHex } from "@/utils/tint";
import { PhChatCircle, PhClock, PhListChecks, PhLockSimple, PhPaperclip } from "@phosphor-icons/vue";

const props = defineProps<{ field: FilterField; value: string; tags: Tag[] }>();

const tokens = useThemeTokens();

const PARTS: Record<string, Component> = {
  blocker: PhLockSimple,
  subtasks: PhListChecks,
  attachments: PhPaperclip,
  comments: PhChatCircle,
};

const tagColor = computed(() => {
  if (props.value === NONE) return "transparent";
  return savedColorToHex(props.tags.find((tag) => tagKey(tag) === props.value)?.color) ?? tokens.value.textDim;
});

const look = computed((): { icon: Component; color?: string } | undefined => {
  if (props.field === "due") return { icon: PhClock };
  if (props.field === "has") return { icon: PARTS[props.value]! };
  const known = [...CARD_TYPES, ...CARD_PRIORITIES].find(({ value }) => value === props.value);
  return known && { icon: known.icon, color: ensureReadable(known.color, tokens.value.text, [tokens.value.card], 3) };
});
</script>
