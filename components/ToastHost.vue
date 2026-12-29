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
        <span class="message">{{ toast.message }}</span>
        <button v-if="toast.action" class="toast-action" type="button" :aria-keyshortcuts="mac ? 'Meta+Z' : 'Control+Z'" @click="runAction">
          {{ toast.action.label }}
          <kbd aria-hidden="true">{{ mac ? "⌘Z" : "Ctrl+Z" }}</kbd>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { isMac } from "@/utils/platform";
import { useEventListener } from "@vueuse/core";

const { toast, dismiss } = useToast();
const { start, stop } = useTimeoutFn(dismiss, () => (toast.value?.isBrief ? 3000 : 8000), { immediate: false });
const mac = isMac();

watch(toast, (next) => (next ? start() : stop()));

const runAction = () => {
  const current = toast.value;
  current?.action?.run();
  // The action may have shown a message of its own, which stays
  if (toast.value?.id === current?.id) dismiss();
};

// An open dialog keeps the focus, so Tab can't reach the message. In a field, the shortcut undoes typing.
useEventListener(document, "keydown", (event: KeyboardEvent) => {
  const isUndo = event.key.toLowerCase() === "z" && !event.shiftKey && !event.altKey
    && (mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
  if (!isUndo || event.repeat || event.defaultPrevented || !toast.value?.action) return;
  if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable]")) return;
  event.preventDefault();
  runAction();
});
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

/* Up to three lines. The margin keeps longer messages off the edges, and one line fits the usual height. */
.message {
  display: -webkit-box;
  min-width: 0;
  margin: 10px 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.toast-action {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
  border-radius: 7px;
  font-weight: 650;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.toast-action kbd {
  border-color: currentcolor;
  color: inherit;
  opacity: 0.75;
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
