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

<template>
  <Teleport to=".default-layout">
    <Modal
      :open="open && !!current"
      :label="$t('components.attachments.preview', { name: current?.name ?? '' })"
      panel-class="attachment-preview"
      @closeModal="$emit('close')"
    >
      <template #content>
        <!-- Focusable, so the arrow keys still work after clicking the background -->
        <div v-if="current" ref="root" class="flex h-full flex-col outline-none" tabindex="-1" @keydown="onKey">
          <header class="flex items-center gap-1 px-4 py-3">
            <!-- Apart from what is shown, so that the passing time is not announced -->
            <p class="sr-only" aria-live="polite">{{ current.name }}. {{ position }}</p>
            <div class="min-w-0 flex-1">
              <p class="flex font-semibold" :title="current.name">
                <span class="truncate whitespace-pre">{{ parts[0] }}</span><span class="shrink-0 whitespace-pre">{{ parts[1] }}</span>
              </p>
              <p class="details">{{ details }}</p>
            </div>
            <template v-if="!missing">
              <button v-if="kind === 'image' && !failed" type="button" class="icon-button size-9" :aria-label="$t(zoomed ? 'components.attachments.zoomOut' : 'components.attachments.zoomIn')" :title="$t(zoomed ? 'components.attachments.zoomOut' : 'components.attachments.zoomIn')" @click="zoom">
                <component :is="zoomed ? PhMagnifyingGlassMinus : PhMagnifyingGlassPlus" class="size-[18px]" />
              </button>
              <button type="button" class="icon-button size-9" :aria-label="$t('components.attachments.open')" :title="$t('components.attachments.open')" @click="openOutside(current)">
                <PhArrowSquareOut class="size-[18px]" />
              </button>
              <button type="button" class="icon-button size-9" :aria-label="$t('components.attachments.reveal')" :title="$t('components.attachments.reveal')" @click="reveal(current)">
                <PhFolderOpen class="size-[18px]" />
              </button>
            </template>
            <button type="button" class="icon-button size-9" data-autofocus :aria-label="$t('general.closeAction')" :title="$t('general.closeAction')" @click="$emit('close')">
              <PhX class="size-[18px]" />
            </button>
          </header>

          <div class="flex min-h-0 flex-1 items-center gap-3 px-4 pb-5">
            <button v-if="attachments.length > 1" type="button" class="icon-button size-9" :aria-label="$t('components.attachments.previous')" @click="step(-1)">
              <PhCaretLeft class="size-[18px]" />
            </button>
            <!-- Focusable while zoomed, so the arrow keys scroll the picture -->
            <div ref="canvas" class="canvas" :class="{ 'is-zoomed': zoomed }" :tabindex="zoomed ? 0 : undefined">
              <div v-if="missing || failed || !['image', 'video', 'audio', 'text'].includes(kind)" class="flex flex-col items-center gap-3.5 text-center">
                <component :is="missing ? PhFileDashed : kindIcons[kind]" class="size-11" />
                <p>{{ $t(missing ? "components.attachments.missing" : "components.attachments.noPreview") }}</p>
                <button v-if="!missing" type="button" class="primary-button flex h-9 items-center gap-2 px-3" @click="openOutside(current)">
                  <PhArrowSquareOut class="size-[17px]" />{{ $t("components.attachments.open") }}
                </button>
              </div>
              <!-- Keyed, so that the error of a file already left is told apart -->
              <img v-else-if="kind === 'image' && src" :key="src" :src="src" :alt="current.name" @error="fail">
              <!-- Keys belong to the player while it has focus -->
              <video v-else-if="kind === 'video' && src" :key="src" :src="src" controls @error="fail" @keydown.stop="passEscape" />
              <audio v-else-if="kind === 'audio' && src" :key="src" :src="src" controls @error="fail" @keydown.stop="passEscape" />
              <div v-else-if="kind === 'text'" class="text-view">
                <p v-if="cutShort" class="mb-3 opacity-75">{{ $t("components.attachments.textCut") }}</p>
                <pre tabindex="0" @keydown="onTextKey">{{ text }}</pre>
              </div>
            </div>
            <button v-if="attachments.length > 1" type="button" class="icon-button size-9" :aria-label="$t('components.attachments.next')" @click="step(1)">
              <PhCaretRight class="size-[18px]" />
            </button>
          </div>
        </div>
      </template>
    </Modal>
  </Teleport>
</template>

<script setup lang="ts">
import type { Attachment } from "@/types/kanban-types";
import { fileExists, fileUrl, readTextStart } from "@/utils/attachmentFiles";
import { fileKind, formatSize, splitName } from "@/utils/attachments";
import {
  PhArrowSquareOut, PhCaretLeft, PhCaretRight, PhFileDashed, PhFolderOpen, PhMagnifyingGlassMinus, PhMagnifyingGlassPlus, PhX,
} from "@phosphor-icons/vue";

/** `attachments` holds only files, in the order to step through. */
const props = defineProps<{ open: boolean; attachments: Attachment[]; currentId: string | null }>();
const emit = defineEmits<{ close: []; "update:currentId": [id: string] }>();

const { t, locale } = useI18n();
const { authorName, when } = useAttachmentText();
const { openOutside, reveal } = useAttachmentActions();

const current = computed(() => props.attachments.find(({ id }) => id === props.currentId));
const kind = computed(() => (current.value ? fileKind(current.value) : "other"));
const src = ref("");
const text = ref("");
const cutShort = ref(false);
const failed = ref(false);
const missing = ref(false);
const zoomed = ref(false);
const canvas = ref<HTMLElement | null>(null);

const parts = computed(() => splitName(current.value?.name ?? ""));
const position = computed(() => {
  const count = props.attachments.length;
  if (count < 2 || !current.value) return "";
  return t("components.attachments.fileOf", { index: props.attachments.indexOf(current.value) + 1, count });
});
const details = computed(() => {
  const attachment = current.value;
  if (!attachment) return "";
  const facts = [authorName(attachment.addedBy, attachment.agentName), when(attachment.createdAt), formatSize(attachment.size ?? 0, locale.value)];
  return `${facts.join(", ")}${position.value ? `. ${position.value}` : ""}`;
});

// Which load is the latest, so that one overtaken by another changes nothing
let load = 0;
watch(
  () => (props.open && current.value ? `${current.value.id}/${current.value.fileId}/${current.value.fileName}` : ""),
  async (file) => {
    const latest = ++load;
    src.value = text.value = "";
    cutShort.value = failed.value = missing.value = zoomed.value = false;
    const attachment = current.value;
    if (!file || !attachment) return;
    try {
      const there = await fileExists(attachment);
      const url = there ? await fileUrl(attachment) : "";
      const start = there && kind.value === "text" ? await readTextStart(attachment) : null;
      if (latest !== load) return;
      missing.value = !there;
      src.value = url;
      if (start) [text.value, cutShort.value] = [start.text, start.cut];
    } catch {
      if (latest === load) failed.value = true;
    }
  },
  { immediate: true },
);

// A step can remove the focused button. The dialog then takes the focus, out of reach of the arrow keys
const root = ref<HTMLElement | null>(null);
watch(
  () => [current.value?.id, missing.value, failed.value],
  () => nextTick(() => {
    const focused = document.activeElement;
    // Only from there, so that a dialog on top keeps the focus
    if (focused === document.body || focused === root.value?.parentElement) root.value?.focus();
  }),
);

/** An element that has been replaced can still report its error, which is not about this file. */
const fail = (event: Event) => {
  if ((event.target as Element).isConnected) failed.value = true;
};
const zoom = () => {
  zoomed.value = !zoomed.value;
  if (zoomed.value) nextTick(() => canvas.value?.focus());
};

const step = (by: number) => {
  const { attachments } = props;
  const index = attachments.findIndex(({ id }) => id === props.currentId);
  if (attachments.length > 1) emit("update:currentId", attachments[(index + by + attachments.length) % attachments.length]!.id);
};
const scrollSteps: Partial<Record<string, [number, number]>> = {
  ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60],
};
// With a modifier, the key is left to the browser
const isShortcut = (event: KeyboardEvent) => event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
// Scrolled in code, as WebKit does not always scroll a focused box with the arrow keys
const scrollByKey = (event: KeyboardEvent, box = event.currentTarget as HTMLElement) => {
  const by = scrollSteps[event.key];
  if (!by || isShortcut(event)) return;
  event.preventDefault();
  event.stopPropagation();
  box.scrollBy(...by);
};
// Text with nothing to scroll sideways leaves Left and Right to step
const onTextKey = (event: KeyboardEvent) => {
  const box = event.currentTarget as HTMLElement;
  if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && box.scrollWidth <= box.clientWidth) return;
  scrollByKey(event);
};
const onKey = (event: KeyboardEvent) => {
  if (isShortcut(event)) return;
  // While zoomed, the arrow keys move the picture and do not step
  if (zoomed.value && canvas.value) scrollByKey(event, canvas.value);
  else if (event.key === "ArrowLeft") step(-1);
  else if (event.key === "ArrowRight") step(1);
};
const passEscape = (event: KeyboardEvent) => event.key === "Escape" && emit("close");
</script>

<!-- Not scoped, as Modal renders the panel. It is dark in every theme, to show pictures on. -->
<style>
.modal-panel.attachment-preview {
  position: fixed;
  inset: 0;
  max-height: none;
  overflow: hidden;
  border-radius: 0;
  background-color: rgb(12 12 18 / 98%);
  color: #f1f1f6;
}

.attachment-preview .details {
  color: #b4b4c2;
  font-size: 12.5px;
}

.attachment-preview .icon-button {
  color: inherit;
}

.attachment-preview .icon-button:hover {
  background-color: rgb(255 255 255 / 14%);
}

.attachment-preview :focus-visible {
  outline-color: #bbb6ff;
}

.attachment-preview .canvas {
  display: flex;
  flex: 1;
  align-items: safe center;
  justify-content: safe center;
  min-width: 0;
  height: 100%;
  overflow: auto;
}

.attachment-preview .canvas img {
  width: auto;
  max-width: 100%;
  max-height: 100%;
  border-radius: 6px;
}

.attachment-preview .canvas video {
  max-width: 100%;
  max-height: 100%;
}

.attachment-preview .canvas.is-zoomed img {
  width: 170%;
  max-width: none;
  max-height: none;
}

.attachment-preview .text-view {
  display: flex;
  flex-direction: column;
  align-self: stretch;
  width: min(900px, 100%);
}

.attachment-preview .canvas pre {
  flex: 1;
  min-height: 0;
  padding: 20px 24px;
  overflow: auto;
  border-radius: 10px;
  background-color: #1d1d25;
  color: #e6e6ee;
  font: 13px/1.65 ui-monospace, Menlo, monospace;
}
</style>
