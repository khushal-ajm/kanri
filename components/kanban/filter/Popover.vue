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
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <slot name="trigger" />
    </PopoverTrigger>
    <PopoverPortal to=".default-layout">
      <PopoverContent :align="align" :side-offset="7" :collision-padding="10" class="menu-panel filter-popover" :aria-label="label">
        <slot />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from "radix-vue";

withDefaults(defineProps<{ label: string; align?: "start" | "end" }>(), { align: "start" });

const open = defineModel<boolean>("open", { default: false });
</script>

<style>
.filter-popover {
  max-height: var(--radix-popover-content-available-height);
  overflow-y: auto;
}

.filter-popover .segments {
  display: inline-flex;
  padding: 2px;
  border-radius: 7px;
  background-color: var(--menu-hover);
  font-size: 12px;
}

.filter-popover .segments button {
  padding: 1px 8px;
  border-radius: 5px;
  color: var(--text-mid);
}

.filter-popover .segments button[aria-pressed="true"] {
  background-color: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
}
</style>
