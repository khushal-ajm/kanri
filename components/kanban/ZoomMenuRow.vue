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
  <div class="flex items-center gap-2.5 py-0.5 pl-2.5 pr-1" role="group" :aria-label="$t('pages.kanban.zoom')">
    <PhMagnifyingGlass class="text-dim size-[17px]" />
    <span class="flex-1">{{ $t("pages.kanban.zoom") }}</span>
    <div class="flex items-center text-[13px]">
      <DropdownMenuItem
        class="zoom-item size-[30px]"
        :aria-label="$t('components.kanban.zoomAdjustment.decreaseLevel')"
        :disabled="columnZoomLevel <= -1"
        @select.prevent="settings.setColumnZoomLevel(columnZoomLevel - 1)"
      >
        <PhMinus class="size-3.5" />
      </DropdownMenuItem>
      <DropdownMenuItem
        class="zoom-item h-[30px] w-12"
        :title="$t('components.kanban.zoomAdjustment.reset')"
        @select.prevent="settings.setColumnZoomLevel(0)"
      >
        {{ columnZoomLevel * 50 + 100 }}%
      </DropdownMenuItem>
      <DropdownMenuItem
        class="zoom-item size-[30px]"
        :aria-label="$t('components.kanban.zoomAdjustment.increaseLevel')"
        :disabled="columnZoomLevel >= 2"
        @select.prevent="settings.setColumnZoomLevel(columnZoomLevel + 1)"
      >
        <PhPlus class="size-3.5" />
      </DropdownMenuItem>
    </div>
  </div>
</template>

<script setup lang="ts">
import { PhMagnifyingGlass, PhMinus, PhPlus } from "@phosphor-icons/vue";
import { DropdownMenuItem } from "radix-vue";

const settings = useSettingsStore();
const { columnZoomLevel } = storeToRefs(settings);
</script>

<style scoped>
.zoom-item {
  display: grid;
  border-radius: 7px;
  cursor: pointer;
  outline: none;
  place-items: center;
}

.zoom-item[data-highlighted] {
  background-color: var(--menu-hover);
}

.zoom-item[data-disabled] {
  opacity: 0.4;
  cursor: default;
}
</style>
