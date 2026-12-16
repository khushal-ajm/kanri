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
  <SettingRow v-slot="{ id }" :label="label" :description="description">
    <SwitchRoot
      :checked="value"
      :aria-labelledby="id"
      :aria-describedby="description ? `${id}-description` : undefined"
      class="setting-switch"
      @update:checked="(checked) => $emit('change', checked)"
    >
      <SwitchThumb class="setting-switch-thumb" />
    </SwitchRoot>
  </SettingRow>
</template>

<script setup lang="ts">
defineProps<{ label: string; description?: string; value: boolean }>();
defineEmits<{ change: [value: boolean] }>();
</script>

<!-- Not scoped, because the switch renders more than one element and would not get the styles -->
<style>
.setting-switch {
  position: relative;
  flex-shrink: 0;
  width: 42px;
  height: 24px;
  border-radius: 12px;
  background-color: var(--text-dim);
  cursor: pointer;
  transition: background-color var(--motion-fast);
}

.setting-switch[data-state="checked"] {
  background-color: var(--accent);
}

.setting-switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: var(--surface-card);
  transform: translateX(3px);
  transition: transform var(--motion-fast);
}

.setting-switch-thumb[data-state="checked"] {
  background-color: var(--on-accent);
  transform: translateX(21px);
}
</style>
