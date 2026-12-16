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
  <component
    :is="to ? NuxtLink : 'button'"
    v-bind="to ? { to } : { type: 'button' }"
    :title="shortcut ? `${label} (${shortcut})` : label"
    :aria-label="collapsed ? label : undefined"
    :aria-current="active ? 'page' : undefined"
    class="sidebar-item"
    :class="{ 'is-active': active, 'is-collapsed': collapsed }"
  >
    <span class="flex size-5 shrink-0 items-center justify-center"><slot /></span>
    <span v-if="!collapsed" class="truncate">{{ label }}</span>
    <kbd v-if="shortcut && !collapsed" class="ml-auto" aria-hidden="true">{{ shortcut }}</kbd>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";

defineProps<{
  label: string;
  collapsed: boolean;
  to?: string;
  active?: boolean;
  shortcut?: string;
}>();
</script>

<style scoped>
.sidebar-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 34px;
  flex-shrink: 0;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--text-mid);
  text-align: left;
  transition: background-color var(--motion-fast);
}

.sidebar-item:hover {
  background-color: var(--surface-hover);
}

.sidebar-item.is-active {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
  font-weight: 600;
}

.sidebar-item.is-collapsed {
  width: 40px;
  height: 40px;
  justify-content: center;
  padding: 0;
}
</style>
