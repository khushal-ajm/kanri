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
  <div class="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5">
    <div class="min-w-[220px] flex-1">
      <h3 :id="id" class="font-medium">{{ label }}</h3>
      <p v-if="description" :id="`${id}-description`" class="text-dim text-[13px]">{{ description }}</p>
    </div>
    <slot :id="id" />
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string; description?: string }>();

const id = useId();
</script>
