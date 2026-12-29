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
  <div>
    <ol ref="list" class="flex flex-col gap-2" :aria-label="label">
      <li v-for="(item, index) in items" :key="item.id" class="flex items-center gap-1">
        <span class="text-dim w-5 shrink-0 text-[13px]" aria-hidden="true">{{ index + 1 }}</span>
        <input
          v-model="item.name"
          class="field h-9 min-w-0 flex-1 px-3"
          type="text"
          maxlength="100"
          :aria-label="$t('modals.journeySetup.name', { list: label, n: index + 1 })"
          @keydown.enter.prevent="add"
        >
        <button
          type="button"
          class="icon-button size-9 disabled:pointer-events-none disabled:opacity-40"
          :disabled="index === 0"
          :aria-label="$t('modals.journeySetup.moveUp', { name: item.name })"
          @click="move(index, -1)"
        >
          <PhArrowUp class="size-4" />
        </button>
        <button
          type="button"
          class="icon-button size-9 disabled:pointer-events-none disabled:opacity-40"
          :disabled="index === items.length - 1"
          :aria-label="$t('modals.journeySetup.moveDown', { name: item.name })"
          @click="move(index, 1)"
        >
          <PhArrowDown class="size-4" />
        </button>
        <button
          type="button"
          class="icon-button size-9 disabled:pointer-events-none disabled:opacity-40"
          :class="{ invisible: item.id === fixedId }"
          :aria-label="$t('modals.journeySetup.removeItem', { name: item.name })"
          @click="remove(index)"
        >
          <PhX class="size-4" />
        </button>
      </li>
    </ol>
    <button ref="addButton" type="button" class="outline-button h-9 px-3" :class="{ 'mt-2': items.length > 0 }" @click="add">
      {{ addLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { generateUniqueID } from "@/utils/idGenerator";
import { PhArrowDown, PhArrowUp, PhX } from "@phosphor-icons/vue";

defineProps<{
  label: string;
  addLabel: string;
  /** An item that can be renamed and moved, but not removed. */
  fixedId?: string;
}>();

const items = defineModel<{ id: string; name: string }[]>({ required: true });

const list = ref<HTMLElement | null>(null);
const addButton = ref<HTMLElement | null>(null);

const add = async () => {
  items.value = [...items.value, { id: generateUniqueID(), name: "" }];
  await nextTick();
  list.value?.querySelector<HTMLElement>("li:last-child input")?.focus();
};

// The buttons move with their item, which loses the focus
const move = async (index: number, by: -1 | 1) => {
  const next = [...items.value];
  const [item] = next.splice(index, 1);
  next.splice(index + by, 0, item!);
  items.value = next;
  await nextTick();
  const [up, down] = list.value!.children[index + by]!.querySelectorAll("button");
  const same = by === -1 ? up : down;
  (same?.disabled ? (by === -1 ? down : up) : same)?.focus();
};

const remove = async (index: number) => {
  items.value = items.value.filter((_, i) => i !== index);
  await nextTick();
  const inputs = list.value?.querySelectorAll("input");
  (inputs?.[Math.min(index, inputs.length - 1)] ?? addButton.value)?.focus();
};
</script>
