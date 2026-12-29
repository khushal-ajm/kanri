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
    <Modal :open="open" :label="$t('components.attachments.all')" panel-class="all-attachments" @closeModal="$emit('close')">
      <template #content>
        <header class="all-top">
          <div class="flex items-center gap-2">
            <h2 class="flex-1 text-lg font-semibold">
              {{ $t("components.attachments.all") }} <span class="text-dim font-medium">{{ attachments.length }}</span>
            </h2>
            <button type="button" class="icon-button size-[30px]" :aria-label="$t('general.closeAction')" :title="$t('general.closeAction')" @click="$emit('close')">
              <PhX class="size-[18px]" />
            </button>
          </div>
          <div class="mt-2.5 flex flex-wrap items-center gap-2.5">
            <div class="relative min-w-[180px] flex-1">
              <PhMagnifyingGlass class="text-dim pointer-events-none absolute left-3 top-2.5 size-4" aria-hidden="true" />
              <input v-model="search" data-autofocus class="field h-9 w-full pl-9 pr-3" type="search" :placeholder="$t('components.attachments.find')" :aria-label="$t('components.attachments.find')">
            </div>
            <div v-if="hasBoth" class="flex gap-0.5" role="group" :aria-label="$t('components.attachments.addedBy')">
              <button v-for="[value, label] in authors" :key="value" type="button" class="choice" :aria-pressed="by === value" @click="by = value">
                {{ $t(`components.attachments.${label}`) }}
              </button>
            </div>
            <div class="flex gap-0.5">
              <button type="button" class="choice" :aria-pressed="!asGrid" :aria-label="$t('components.attachments.asList')" :title="$t('components.attachments.asList')" @click="asGrid = false"><PhRows class="size-[17px]" /></button>
              <button type="button" class="choice" :aria-pressed="asGrid" :aria-label="$t('components.attachments.asGrid')" :title="$t('components.attachments.asGrid')" @click="asGrid = true"><PhSquaresFour class="size-[17px]" /></button>
            </div>
          </div>
        </header>

        <div class="all-body custom-scrollbar">
          <p v-if="attachments.length === 0" class="text-dim py-3">{{ $t("components.attachments.empty") }}</p>
          <p v-else-if="found.length === 0" class="text-dim py-3">{{ $t("components.attachments.noMatch", { count: attachments.length }) }}</p>
          <section v-for="group in groups" :key="group.comment?.id ?? 'card'">
            <h3 v-if="group.heading" class="group-heading">{{ group.heading }}</h3>
            <div :class="{ 'comment-group': group.comment }">
              <button v-if="group.comment" type="button" class="from-comment" :title="$t('components.attachments.goToComment')" @click="$emit('jump', group.comment.id)">
                <PhChatCircle class="size-[15px] shrink-0" />
                <b class="shrink-0 font-semibold">{{ authorName(group.comment.author, group.comment.agentName) }}</b>
                <span class="truncate">{{ hasCommentText(group.comment.text) ? group.comment.text : $t("components.attachments.noText") }}</span>
                <span class="text-dim ml-auto shrink-0">{{ $t("components.attachments.fileCount", { count: group.files.length }, group.files.length) }}</span>
              </button>
              <ul :class="asGrid ? 'file-grid' : 'file-list'">
                <AttachmentsRow
                  v-for="attachment in group.files"
                  :key="attachment.id"
                  :attachment="attachment"
                  :card="card"
                  :as-tile="asGrid"
                  grouped
                  @open="$emit('open', attachment.id)"
                  @rename="(name) => $emit('rename', attachment.id, name)"
                  @remove="$emit('remove', attachment.id)"
                  @cover="$emit('cover', attachment.id)"
                  @locate="$emit('locate', attachment.id)"
                />
              </ul>
            </div>
          </section>
        </div>

        <footer class="all-foot">
          <button type="button" class="quiet-button flex h-8 items-center gap-2 px-2.5" @click="$emit('pick')"><PhPlus class="size-4" />{{ $t("components.attachments.attachFile") }}</button>
          <button type="button" class="quiet-button flex h-8 items-center gap-2 px-2.5" @click="$emit('link')"><PhLink class="size-4" />{{ $t("components.attachments.attachLink") }}</button>
        </footer>
      </template>
    </Modal>
  </Teleport>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";
import { newestFirst } from "@/utils/attachments";
import { hasCommentText, sortComments } from "@/utils/comments";
import { PhChatCircle, PhLink, PhMagnifyingGlass, PhPlus, PhRows, PhSquaresFour, PhX } from "@phosphor-icons/vue";

const props = defineProps<{ open: boolean; card: Card }>();
defineEmits<{
  close: []; pick: []; link: []; open: [id: string]; rename: [id: string, name: string]; remove: [id: string];
  cover: [id: string]; locate: [id: string]; jump: [commentId: string];
}>();

const { t } = useI18n();
const { authorName } = useAttachmentText();

const search = ref("");
const by = ref<"all" | "user" | "agent">("all");
const asGrid = ref(false);
const authors = [["all", "byAll"], ["user", "byYou"], ["agent", "byAgents"]] as const;
watch(() => props.open, () => {
  search.value = "";
  by.value = "all";
});

const attachments = computed(() => newestFirst(props.card.attachments ?? []));
const hasBoth = computed(() => new Set(attachments.value.map(({ addedBy }) => addedBy)).size > 1);
// The filter is hidden then, and would hide every file
watch(hasBoth, (both) => !both && (by.value = "all"));
const found = computed(() => {
  const text = search.value.trim().toLowerCase();
  return attachments.value.filter((a) => (by.value === "all" || a.addedBy === by.value) && a.name.toLowerCase().includes(text));
});

/** The card's own files, then each comment's, newest comment first. */
const groups = computed(() => {
  const all = sortComments(props.card.comments ?? []).reverse();
  const comments = all
    .map((comment) => ({ comment, files: found.value.filter((a) => a.commentId === comment.id) }))
    .filter(({ files }) => files.length > 0);
  // A file whose comment is gone is listed with the card's own, rather than left out
  const ids = new Set(all.map(({ id }) => id));
  const own = found.value.filter((a) => !a.commentId || !ids.has(a.commentId));
  return [
    ...(own.length ? [{ comment: undefined, files: own, heading: t("components.attachments.onCard") }] : []),
    ...comments.map((group, index) => ({ ...group, heading: index === 0 ? t("components.attachments.inComments") : "" })),
  ];
});
</script>

<!-- Not scoped, as Modal renders the panel -->
<style>
.modal-panel.all-attachments {
  display: flex;
  flex-direction: column;
  width: 860px;
  max-width: 100%;
  height: min(780px, 100%);
  overflow: hidden;
  border-radius: 18px;
  background-color: var(--surface-card);
}

.all-attachments .all-top {
  padding: 18px 24px 12px;
  border-bottom: 1px solid var(--border);
}

.all-attachments .all-body {
  flex: 1;
  min-height: 0;
  padding: 4px 24px 20px;
  overflow-y: auto;
}

.all-attachments .all-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0 14px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
}

.all-attachments .choice {
  display: inline-grid;
  min-width: 30px;
  height: 30px;
  padding: 0 9px;
  border-radius: 7px;
  color: var(--text-mid);
  font-size: 13px;
  place-items: center;
}

.all-attachments .choice:hover {
  background-color: var(--menu-hover);
}

.all-attachments .choice[aria-pressed="true"] {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
  font-weight: 600;
}

.all-attachments .group-heading {
  margin: 12px 0 4px;
  color: var(--text-mid);
  font-size: 13px;
  font-weight: 600;
}

.all-attachments .comment-group {
  margin-bottom: 10px;
  padding-left: 14px;
  border-left: 2px solid var(--border);
}

.all-attachments .comment-group:hover {
  border-color: var(--accent);
}

.all-attachments .from-comment {
  display: flex;
  align-items: center;
  gap: 8px;
  width: calc(100% + 8px);
  height: 32px;
  margin-left: -8px;
  padding: 0 8px;
  border-radius: 8px;
  color: var(--text-mid);
  font-size: 13px;
  text-align: left;
}

.all-attachments .from-comment:hover {
  background-color: var(--menu-hover);
  color: var(--accent-ink);
}

.all-attachments .file-list {
  margin: 0 -10px;
}

.all-attachments .file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
}

.all-attachments .comment-group .file-grid {
  margin: 6px 0;
}
</style>
