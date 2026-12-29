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
  <li :class="[asTile ? 'tile' : 'file', { 'is-missing': missing }]">
    <AttachmentsThumb :attachment="attachment" @missing="missing = true" />
    <div class="min-w-0 flex-1">
      <input
        v-if="renaming"
        ref="nameField"
        v-model="newName"
        class="field relative w-full px-1.5 py-0.5"
        :aria-label="$t('components.attachments.renameLabel')"
        maxlength="200"
        @blur="saveName"
        @keydown.enter="onEnter"
        @keydown.esc.stop="onEscape"
      >
      <button v-else ref="nameButton" type="button" class="file-name" :title="attachment.name" :disabled="missing" @click="$emit('open')">
        <span class="stem">{{ stem }}</span><span class="shrink-0 whitespace-pre">{{ tail }}</span>
      </button>
      <p v-if="missing" class="text-danger text-[12.5px]">{{ $t("components.attachments.missing") }}</p>
      <div v-else class="file-meta">
        <span class="inline-flex items-center gap-1" :class="{ agent: attachment.addedBy === 'agent' }">
          <PhRobot v-if="attachment.addedBy === 'agent'" class="size-3.5" aria-hidden="true" />{{ authorName(attachment.addedBy, attachment.agentName) }}
        </span>
        <!-- Above the area that opens the file, so its full time can be seen -->
        <time class="relative" :datetime="new Date(attachment.createdAt).toISOString()" :title="fullTime(attachment.createdAt)">{{ when(attachment.createdAt) }}</time>
        <template v-if="!asTile">
          <span>{{ attachment.kind === "link" ? host : formatSize(attachment.size ?? 0, locale) }}</span>
          <button v-if="attachment.commentId && !grouped" type="button" class="text-link relative max-w-full truncate" :title="$t('components.attachments.goToComment')" @click="$emit('jump')">
            {{ origin }}
          </button>
        </template>
      </div>
    </div>

    <div class="file-actions">
      <template v-if="missing">
        <button ref="locateButton" type="button" class="quiet-button h-8 px-2.5" @click="$emit('locate')">{{ $t("components.attachments.locate") }}</button>
        <button type="button" class="quiet-button h-8 px-2.5" @click="$emit('remove')">{{ $t("components.attachments.remove") }}</button>
      </template>
      <Dropdown v-else align="end" content-class="above-modals" @open-change="onMenu" @close-auto-focus="onMenuClosed">
        <template #trigger>
          <button type="button" class="icon-button more size-[30px]" :aria-label="$t('components.attachments.more', { name: attachment.name })">
            <PhDotsThree weight="bold" class="size-[18px]" />
          </button>
        </template>
        <template #content>
          <DropdownMenuItem class="menu-item" @select="openOutside(attachment)">
            <PhArrowSquareOut />{{ $t(attachment.kind === "link" ? "components.attachments.openLink" : "components.attachments.open") }}
          </DropdownMenuItem>
          <DropdownMenuItem v-if="attachment.kind === 'file'" class="menu-item" @select="reveal(attachment)">
            <PhFolderOpen />{{ $t("components.attachments.reveal") }}
          </DropdownMenuItem>
          <DropdownMenuItem class="menu-item" @select="startRenaming">
            <PhPencilSimple />{{ $t("components.attachments.rename") }}
          </DropdownMenuItem>
          <DropdownMenuItem v-if="fileKind(attachment) === 'image'" class="menu-item" @select="$emit('cover')">
            <PhImage />{{ $t(card.coverId === attachment.id ? "components.attachments.removeCover" : "components.attachments.useAsCover") }}
          </DropdownMenuItem>
          <div class="menu-separator" />
          <DropdownMenuItem class="menu-item is-danger" @select="$emit('remove')">
            <PhTrash />{{ $t("components.attachments.remove") }}
          </DropdownMenuItem>
        </template>
      </Dropdown>
    </div>
  </li>
</template>

<script setup lang="ts">
import type { Attachment, Card } from "@/types/kanban-types";
import { fileKind, formatSize, splitName } from "@/utils/attachments";
import { PhArrowSquareOut, PhDotsThree, PhFolderOpen, PhImage, PhPencilSimple, PhRobot, PhTrash } from "@phosphor-icons/vue";
import { DropdownMenuItem } from "radix-vue";

const props = defineProps<{
  attachment: Attachment;
  card: Card;
  asTile?: boolean;
  /** Under its comment already, so it doesn't name it. */
  grouped?: boolean;
}>();
const emit = defineEmits<{ open: []; rename: [name: string]; remove: []; cover: []; locate: []; jump: [] }>();

const { t, locale } = useI18n();
const { openOutside, reveal } = useAttachmentActions();

const { authorName, when, fullTime } = useAttachmentText();

const nameButton = ref<HTMLButtonElement | null>(null);
const focusName = () => nextTick(() => nameButton.value?.focus());

const missing = ref(false);
const locateButton = ref<HTMLButtonElement | null>(null);
// A located file has a new ID
watch(() => props.attachment.fileId, () => {
  // The Locate button goes away now, so the focus moves on from it
  if (locateButton.value && document.activeElement === locateButton.value) focusName();
  missing.value = false;
});

const parts = computed(() => splitName(props.attachment.name));
const stem = computed(() => parts.value[0]);
const tail = computed(() => parts.value[1]);

const host = computed(() => new URL(props.attachment.url!).host);
const origin = computed(() => {
  const text = props.card.comments?.find(({ id }) => id === props.attachment.commentId)?.text.trim();
  if (!text) return t("components.attachments.inSomeComment");
  return t("components.attachments.inComment", { text: text.length > 32 ? `${text.slice(0, 32).trimEnd()}…` : text });
});

// While its menu is open, the row counts as a dialog, so Esc closes the menu and not the dialog behind it
const menu = useModalStack();
const onMenu = (open: boolean) => (open ? menu.add() : menu.remove());
onBeforeUnmount(menu.remove);

const renaming = ref(false);
const newName = ref("");
const nameField = ref<HTMLInputElement | null>(null);
let renameNext = false;
const startRenaming = () => (renameNext = true);
// The field takes focus once the closing menu would give it back to its button
const onMenuClosed = (event: Event) => {
  if (!renameNext) return;
  renameNext = false;
  event.preventDefault();
  newName.value = props.attachment.name;
  renaming.value = true;
  // Typing replaces the name and keeps the extension
  const dot = props.attachment.kind === "file" ? newName.value.lastIndexOf(".") : -1;
  nextTick(() => {
    nameField.value?.focus();
    nameField.value?.setSelectionRange(0, dot > 0 ? dot : newName.value.length);
  });
};
const saveName = () => {
  if (!renaming.value) return;
  renaming.value = false;
  if (newName.value.trim() && newName.value.trim() !== props.attachment.name) emit("rename", newName.value.trim());
};
const onEnter = (event: KeyboardEvent) => {
  // Enter that only confirms composed text. WebKit marks it with key code 229 alone
  if (event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  saveName();
  focusName();
};
const onEscape = () => {
  renaming.value = false;
  focusName();
};
</script>

<style scoped>
.file {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 6px 10px;
  border-radius: 10px;
}

.file:hover,
.file:focus-within {
  background-color: var(--menu-hover);
}

.file.is-missing {
  flex-wrap: wrap;
}

.file-name {
  display: flex;
  max-width: 100%;
  border-radius: 4px;
  font-weight: 550;
  text-align: left;
  white-space: nowrap;
}

/* The whole row opens the file */
.file-name::before {
  position: absolute;
  inset: 0;
  content: "";
}

.stem {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre;
}

.file-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: 12px;
  color: var(--text-dim);
  font-size: 12.5px;
}

.file-meta .agent {
  color: var(--text-mid);
  font-weight: 550;
}

/* Above the area that opens the file */
.file-actions {
  position: relative;
  display: flex;
  gap: 2px;
}

.more {
  opacity: 0;
}

.file:hover .more,
.file:focus-within .more,
.tile:hover .more,
.tile:focus-within .more,
.more[data-state="open"] {
  opacity: 1;
}

.tile {
  position: relative;
  min-width: 0;
}

.tile .thumb {
  width: 100%;
  height: 104px;
  border-radius: 9px;
}

.tile:hover .thumb {
  border-color: var(--accent);
}

.tile .thumb :deep(svg) {
  width: 30px;
  height: 30px;
}

.tile .file-name {
  margin-top: 6px;
  font-size: 13px;
}

.tile .file-meta {
  flex-wrap: nowrap;
  overflow: hidden;
  font-size: 12px;
  white-space: nowrap;
}

/* Over the picture's corner */
.tile:not(.is-missing) .file-actions {
  position: absolute;
  top: 5px;
  right: 5px;
}

.tile .more {
  background-color: var(--surface-card);
}

.tile.is-missing .file-actions {
  flex-wrap: wrap;
}

/* No pointer to hover with on narrow touch screens */
@media (max-width: 859px) {
  .more {
    opacity: 1;
  }
}
</style>
