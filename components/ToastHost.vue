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
  <div role="status" class="pointer-events-none fixed inset-x-0 bottom-7 z-[10000001] flex justify-center px-4">
    <Transition name="toast">
      <div
        v-if="toast"
        :key="toast.id"
        class="toast pointer-events-auto"
        @mouseenter="stop"
        @mouseleave="start"
        @focusin="stop"
        @focusout="start"
      >
        <span class="truncate">{{ toast.message }}</span>
        <button v-if="toast.action" class="toast-action" type="button" @click="runAction">
          {{ toast.action.label }}
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
const { toast, dismiss } = useToast();
const { start, stop } = useTimeoutFn(dismiss, 8000, { immediate: false });

watch(toast, (next) => (next ? start() : stop()));

const runAction = () => {
  const run = toast.value?.action?.run;
  // The action may show a message of its own, so clear this one first
  dismiss();
  run?.();
};
</script>

<style scoped>
.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 560px;
  min-height: 46px;
  padding: 0 8px 0 18px;
  border-radius: 11px;
  background-color: var(--text);
  color: var(--bg-primary);
  box-shadow: var(--shadow-popup);
}

.toast-action {
  flex-shrink: 0;
  height: 32px;
  padding: 0 10px;
  border-radius: 7px;
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.toast-action:focus-visible {
  outline-color: currentColor;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--motion-medium) ease,
    transform var(--motion-medium) ease;
}

.toast-leave-active {
  position: absolute;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
