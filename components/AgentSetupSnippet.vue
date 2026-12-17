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

<!-- A setup command or snippet in Settings, shown in full with a copy button. -->

<template>
  <div class="px-5 py-3.5">
    <div class="mb-2.5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <div class="min-w-[220px] flex-1">
        <h3 :id="id" class="font-medium">{{ label }}</h3>
        <p class="text-dim text-[13px]">{{ description }}</p>
      </div>
      <button type="button" class="outline-button h-9 px-3" :aria-label="copyLabel" @click="copy">
        {{ copied ? $t("pages.settings.agentSetupCopied") : $t("pages.settings.agentSetupCopy") }}
      </button>
    </div>
    <pre
      :aria-labelledby="id"
      class="bg-elevation-1 overflow-x-auto whitespace-pre rounded-lg px-3 py-2 font-mono text-[12px]"
    ><code>{{ text }}</code></pre>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ label: string; description: string; copyLabel: string; text: string }>();

const id = useId();
const copied = ref(false);
let reset: ReturnType<typeof setTimeout> | undefined;

const copy = async () => {
  await navigator.clipboard.writeText(props.text);
  copied.value = true;
  clearTimeout(reset);
  reset = setTimeout(() => (copied.value = false), 2000);
};

onBeforeUnmount(() => clearTimeout(reset));
</script>
