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
  <transition name="modal-fade">
    <div
      v-if="open"
      ref="overlay"
      :class="blurBackground ? 'backdrop-blur-sm' : ''"
      class="modal z-huge inset-0 flex items-center justify-center p-4"
      @pointerdown.self="clickOutsideClose && close()"
    >
      <FocusScope trapped loop as-child @mount-auto-focus="focusFirstField">
        <div
          role="dialog"
          aria-modal="true"
          :aria-label="label"
          tabindex="-1"
          class="modal-panel bg-elevation-1 max-h-full overflow-auto py-5 pl-8 pr-6"
        >
          <slot name="content" />
        </div>
      </FocusScope>
    </div>
  </transition>
</template>

<script setup lang="ts">
import emitter from "@/utils/emitter";
import { FocusScope } from "radix-vue";

const props = withDefaults(
  defineProps<{
    open?: boolean;
    label?: string;
    blurBackground?: boolean;
    clickOutsideToClose?: boolean;
  }>(),
  {
    open: false,
    label: undefined,
    blurBackground: true,
    clickOutsideToClose: true,
  }
);

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "enterKeyPressed"): void;
}>();

const modalStack = useModalStack();
const clickOutsideClose = ref(props.clickOutsideToClose);
const overlay = ref<HTMLElement | null>(null);

// Fields save when they lose focus, which must happen before closing unmounts them
const close = () => {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && overlay.value?.contains(focused)) focused.blur();
  emit("closeModal");
};

const preventOutsideClose = () => {
  clickOutsideClose.value = false;
};
const allowOutsideClose = () => {
  clickOutsideClose.value = true;
};

// Focus the field marked with data-autofocus, or the dialog itself
const focusFirstField = (event: Event) => {
  event.preventDefault();
  const panel = event.target as HTMLElement;
  const field = panel.querySelector<HTMLElement>("[data-autofocus]");
  (field ?? panel).focus();
};

const keyDownListener = (e: KeyboardEvent) => {
  if (!modalStack.isTopmost()) return;

  if (e.key === "Escape") {
    close();
  } else if (e.key === "Enter") {
    // Focused controls handle Enter themselves
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, [contenteditable]")) return;
    emit("enterKeyPressed");
  }
};

watch(
  () => props.open,
  (open) => {
    if (open) {
      clickOutsideClose.value = props.clickOutsideToClose;
      modalStack.add();
    } else {
      modalStack.remove();
    }
  },
  { immediate: true }
);

onMounted(() => {
  document.addEventListener("keydown", keyDownListener);
  emitter.on("modalPreventClickOutsideClose", preventOutsideClose);
  emitter.on("modalEnableClickOutsideClose", allowOutsideClose);
});

onBeforeUnmount(() => {
  modalStack.remove();
  document.removeEventListener("keydown", keyDownListener);
  emitter.off("modalPreventClickOutsideClose", preventOutsideClose);
  emitter.off("modalEnableClickOutsideClose", allowOutsideClose);
});
</script>

<style>
.modal {
  position: fixed;
  background-color: rgb(19 19 24 / 45%);
}

.modal-panel {
  border-radius: 16px;
  box-shadow: 0 16px 44px rgb(0 0 0 / 28%);
}

.modal-panel:focus-visible {
  outline: none;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity var(--motion-medium) ease-out;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.z-huge {
  z-index: 10000000;
}
</style>
