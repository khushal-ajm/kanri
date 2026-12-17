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
  <textarea
    ref="textarea"
    v-model="input"
    class="name"
    :aria-label="$t('modals.editCard.name')"
    :spellcheck="!settings.disableSpellcheck"
    maxlength="1000"
    rows="1"
    @blur="save"
    @keydown.enter.prevent="textarea?.blur()"
  />
</template>

<script setup lang="ts">
const props = defineProps<{ name: string }>();
const emit = defineEmits<{ save: [name: string] }>();

const settings = useSettingsStore();
const { textarea, input } = useTextareaAutosize({ input: props.name });

// The name as last shown. A change from outside, such as an agent's rename,
// replaces the field's text unless I have edited it since.
let shown = props.name;
watch(
  () => props.name,
  (name) => {
    if (input.value === shown) input.value = name;
    shown = name;
  },
);

// Saves only my own edit, so clicking out without typing keeps any outside rename
const save = () => {
  if (!/\S/.test(input.value)) input.value = props.name;
  else if (input.value !== shown) emit("save", input.value);
};
</script>

<style scoped>
.name {
  display: block;
  flex-shrink: 0;
  width: calc(100% + 20px);
  margin: -4px -10px;
  padding: 4px 10px;
  overflow: hidden;
  border-radius: 10px;
  background: transparent;
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 30px;
  resize: none;
}

.name:hover {
  background-color: var(--bg-primary);
}

.name:focus {
  background-color: var(--bg-primary);
  outline: 2px solid var(--accent);
  outline-offset: 0;
}
</style>
