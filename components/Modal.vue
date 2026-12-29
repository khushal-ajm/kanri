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
      class="modal z-huge inset-0 flex items-center justify-center p-4"
      @pointerdown.self="clickOutsideToClose && close()"
    >
      <FocusScope trapped loop as-child @mount-auto-focus="focusFirstField">
        <div
          role="dialog"
          aria-modal="true"
          :aria-label="label ?? title"
          tabindex="-1"
          :class="panelClass"
          class="modal-panel custom-scrollbar max-h-full overflow-auto"
        >
          <header v-if="title" class="mb-4 flex items-start justify-between gap-4">
            <h1 class="min-w-0 text-xl font-semibold leading-8 [overflow-wrap:anywhere]">{{ title }}</h1>
            <button
              type="button"
              class="icon-button -mr-1.5 size-8"
              :aria-label="$t('general.closeAction')"
              @click="close"
            >
              <PhX class="size-[18px]" />
            </button>
          </header>
          <slot name="content" />
        </div>
      </FocusScope>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { PhX } from "@phosphor-icons/vue";
import { FocusScope } from "radix-vue";

const props = withDefaults(
  defineProps<{
    open?: boolean;
    /** Shown at the top with a close button. Leave it out for dialogs with their own header. */
    title?: string;
    /** Names the dialog for screen readers when there is no title. */
    label?: string;
    clickOutsideToClose?: boolean;
    panelClass?: string;
  }>(),
  {
    open: false,
    title: undefined,
    label: undefined,
    clickOutsideToClose: true,
    panelClass: "modal-default w-[30rem]",
  }
);

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "enterKeyPressed"): void;
}>();

const modalStack = useModalStack();
const overlay = ref<HTMLElement | null>(null);

// Fields save when they lose focus, which must happen before closing unmounts them
const close = () => {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && overlay.value?.contains(focused)) focused.blur();
  emit("closeModal");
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
    if (modalStack.claim(e)) close();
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
      modalStack.add();
    } else {
      modalStack.remove();
    }
  },
  { immediate: true }
);

onMounted(() => {
  document.addEventListener("keydown", keyDownListener);
});

onBeforeUnmount(() => {
  modalStack.remove();
  document.removeEventListener("keydown", keyDownListener);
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

.modal-default {
  max-width: 100%;
  padding: 20px 24px 24px;
  background-color: var(--surface-card);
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

/* For a dialog that must cover another one wherever it is in the page, such as a confirmation */
.modal.above-modals,
.menu-panel.above-modals {
  z-index: 10000001;
}
</style>
