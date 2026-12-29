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
  <section class="flex flex-col" :aria-label="$t('components.attachments.title')">
    <div class="flex min-h-[30px] items-center gap-2">
      <h3 class="flex-1 font-semibold">
        {{ $t(hasMore ? "components.attachments.recent" : "components.attachments.title") }}
        <span v-if="!hasMore && attachments.length > 0" class="text-dim font-medium">{{ attachments.length }}</span>
      </h3>
      <button v-if="hasMore" type="button" class="quiet-button h-8 px-2.5" @click="showAll = true">
        {{ $t("components.attachments.showAll", { count: attachments.length }) }}
      </button>
    </div>

    <ul v-if="copies.length > 0" class="-mx-2.5">
      <li v-for="copy in copies" :key="copy.key" class="copy" :class="{ 'is-failed': copy.status === 'failed' }">
        <span class="copy-icon"><PhFile class="size-[22px]" aria-hidden="true" /></span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-[550]" :title="copy.name">{{ copy.name }}</p>
          <p v-if="copy.status === 'failed'" role="alert" class="text-danger text-[12.5px]">
            {{ $t(`components.attachments.failed.${copy.reason}`) }}
          </p>
          <p v-else-if="copy.total === 0" class="text-dim text-[12.5px]">{{ $t("components.attachments.copyingNoSize") }}</p>
          <template v-else>
            <p class="text-dim text-[12.5px]">
              {{ $t("components.attachments.copying", { percent: percent(copy), size: formatSize(copy.total, locale) }) }}
            </p>
            <div class="copy-bar" role="progressbar" :aria-label="copy.name" :aria-valuenow="percent(copy)" aria-valuemin="0" aria-valuemax="100">
              <div :style="{ transform: `scaleX(${percent(copy) / 100})` }" />
            </div>
          </template>
        </div>
        <button type="button" class="quiet-button h-8 px-2.5" @click="$emit('dismissCopy', copy.key)">
          {{ $t(copy.status === "failed" ? "components.attachments.dismiss" : "general.cancelAction") }}
        </button>
      </li>
    </ul>

    <ul v-if="attachments.length > 0" class="-mx-2.5">
      <AttachmentsRow
        v-for="attachment in attachments.slice(0, recentCount)"
        :key="attachment.id"
        :attachment="attachment"
        :card="card"
        @open="open(attachment.id)"
        @rename="(name) => $emit('rename', attachment.id, name)"
        @remove="$emit('remove', attachment.id)"
        @cover="toggleCover(attachment.id)"
        @locate="$emit('locate', attachment.id)"
        @jump="$emit('jump', attachment.commentId!)"
      />
    </ul>
    <p v-else-if="copies.length === 0" class="text-dim py-1">{{ $t("components.attachments.empty") }}</p>

    <form v-if="addingLink" class="mt-1.5 flex flex-wrap items-start gap-2" @submit.prevent="saveLink" @keydown.esc.stop="stopAddingLink">
      <input
        ref="linkInput"
        v-model="linkUrl"
        class="field h-9 min-w-[220px] flex-[2] px-2.5"
        type="text"
        inputmode="url"
        placeholder="https://"
        :aria-label="$t('components.attachments.linkAddress')"
      >
      <input
        v-model="linkName"
        class="field h-9 min-w-[140px] flex-1 px-2.5"
        type="text"
        maxlength="200"
        :aria-label="$t('components.attachments.linkName')"
        :placeholder="$t('components.attachments.linkName')"
      >
      <button type="submit" class="primary-button h-9 px-3">{{ $t("components.attachments.attachLink") }}</button>
      <button type="button" class="quiet-button h-9 px-3" @click="stopAddingLink">{{ $t("general.cancelAction") }}</button>
      <p v-if="linkProblem" role="alert" class="text-danger w-full text-[13px]">{{ $t("components.attachments.linkInvalid") }}</p>
    </form>
    <div v-else class="flex flex-wrap gap-2">
      <button type="button" class="add-attachment" @click="$emit('pick')">
        <PhPlus class="size-[17px]" />{{ $t("components.attachments.attachFile") }}
      </button>
      <button ref="linkButton" type="button" class="add-attachment" @click="startAddingLink">
        <PhLink class="size-[17px]" />{{ $t("components.attachments.attachLink") }}
      </button>
    </div>

    <!-- Before the preview, which opens on top of it -->
    <AttachmentsAllFiles
      :open="showAll"
      :card="card"
      @close="showAll = false"
      @pick="$emit('pick')"
      @link="closeAllThen(startAddingLink)"
      @open="open"
      @rename="(id, name) => $emit('rename', id, name)"
      @remove="(id) => $emit('remove', id)"
      @cover="toggleCover"
      @locate="(id) => $emit('locate', id)"
      @jump="(id) => closeAllThen(() => $emit('jump', id))"
    />
    <AttachmentsPreview
      :open="previewId !== null"
      :attachments="files"
      :current-id="previewId"
      @update:current-id="(id) => (previewId = id)"
      @close="previewId = null"
    />
  </section>
</template>

<script setup lang="ts">
import type { FileCopy } from "@/composables/useFileCopies";
import type { Card } from "@/types/kanban-types";
import { formatSize, isWebUrl, newestFirst } from "@/utils/attachments";
import { PhFile, PhLink, PhPlus } from "@phosphor-icons/vue";

const props = defineProps<{ card: Card; copies: FileCopy[] }>();
const emit = defineEmits<{
  pick: [];
  link: [url: string, name: string];
  rename: [id: string, name: string];
  remove: [id: string];
  setCover: [id: string | null];
  locate: [id: string];
  jump: [commentId: string];
  dismissCopy: [key: string];
}>();

const { locale } = useI18n();
const { openOutside } = useAttachmentActions();

const recentCount = 4;
const attachments = computed(() => newestFirst(props.card.attachments ?? []));
const files = computed(() => attachments.value.filter(({ kind }) => kind === "file"));
const hasMore = computed(() => attachments.value.length > recentCount);

const showAll = ref(false);
/** Waits for the closing dialog to give focus back, so `next` can move it on. */
const closeAllThen = async (next: () => void) => {
  showAll.value = false;
  await nextTick();
  setTimeout(next);
};

const previewId = ref<string | null>(null);
/** Previews a file, or opens a link in the browser. */
const open = (id: string) => {
  const attachment = attachments.value.find((a) => a.id === id);
  if (attachment?.kind === "link") openOutside(attachment);
  else previewId.value = id;
};
defineExpose({ open });

const toggleCover = (id: string) => emit("setCover", props.card.coverId === id ? null : id);
const percent = ({ copied, total }: FileCopy) => Math.min(100, Math.floor((copied / total) * 100));

const addingLink = ref(false);
const linkUrl = ref("");
const linkName = ref("");
const linkProblem = ref(false);
const linkInput = ref<HTMLInputElement | null>(null);
const linkButton = ref<HTMLButtonElement | null>(null);
const startAddingLink = () => {
  linkUrl.value = linkName.value = "";
  linkProblem.value = false;
  addingLink.value = true;
  nextTick(() => linkInput.value?.focus());
};
const stopAddingLink = () => {
  addingLink.value = false;
  nextTick(() => linkButton.value?.focus());
};
const saveLink = () => {
  const url = linkUrl.value.trim();
  linkProblem.value = !isWebUrl(url);
  if (linkProblem.value) return linkInput.value?.focus();
  emit("link", url, linkName.value.trim());
  stopAddingLink();
};
</script>

<style scoped>
.add-attachment {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 34px;
  margin-left: -8px;
  padding: 0 10px 0 8px;
  border-radius: 8px;
  color: var(--text-dim);
}

.add-attachment:hover {
  background-color: var(--menu-hover);
}

/* Laid out like the rows of attached files */
.copy {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  padding: 6px 10px;
}

.copy-icon {
  display: grid;
  flex-shrink: 0;
  width: 58px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background-color: var(--bg-primary);
  color: var(--text-mid);
  place-items: center;
}

.copy.is-failed .copy-icon {
  border-style: dashed;
  color: var(--danger);
}

.copy-bar {
  max-width: 260px;
  height: 6px;
  margin-top: 6px;
  overflow: hidden;
  border-radius: 3px;
  background-color: var(--border);
}

.copy-bar > div {
  height: 100%;
  background-color: var(--accent);
  transform-origin: left;
  transition: transform var(--motion-medium) ease-out;
}
</style>
