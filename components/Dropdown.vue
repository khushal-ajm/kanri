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
  <DropdownMenuRoot @update:open="(open: boolean) => $emit('openChange', open)">
    <DropdownMenuTrigger asChild>
      <slot name="trigger" />
    </DropdownMenuTrigger>

    <DropdownMenuPortal to=".default-layout">
      <DropdownMenuContent
        :align="align"
        :class="[classes, contentClass]"
        :side-offset="sideOffset"
        @close-auto-focus="$emit('closeAutoFocus', $event)"
      >
        <slot name="content" />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    align?: "start" | "center" | "end" | undefined;
    sideOffset?: number;
    contentClass?: string;
  }>(),
  {
    align: undefined,
    sideOffset: 5,
    contentClass: undefined,
  }
);

// Sent as the menu closes, just before it gives focus back to its button
defineEmits<{ closeAutoFocus: [event: Event]; openChange: [open: boolean] }>();

const globalSettingsStore = useSettingsStore();

const classes = computed(() => {
  let dropdownClasses =
    "menu-panel";

  if (globalSettingsStore.animationsEnabled) {
    dropdownClasses +=
      "  data-[side=bottom]:animate-slideUpAndFade data-[side=left]:animate-slideRightAndFade data-[side=right]:animate-slideLeftAndFade data-[side=top]:animate-slideDownAndFade";
  }

  return dropdownClasses;
});
</script>
