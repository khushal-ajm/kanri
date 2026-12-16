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
  <section class="mb-8" :aria-labelledby="id">
    <h2 :id="id" class="mb-2.5 text-base font-semibold">{{ title }}</h2>
    <div class="setting-group"><slot /></div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();

const id = useId();
</script>

<style>
.setting-group {
  border: 1px solid var(--border);
  border-radius: 14px;
  background-color: var(--surface-card);
}

.setting-group > * + * {
  border-top: 1px solid var(--border);
}
</style>
