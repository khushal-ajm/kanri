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
  <section class="flex flex-col gap-3" :aria-label="$t('modals.editCard.commentsTitle')">
    <h3 class="font-semibold">{{ $t("modals.editCard.commentsTitle") }}</h3>

    <article v-for="comment in sorted" :key="comment.id" class="comment">
      <header class="flex items-center gap-2 text-[13px]">
        <span class="font-semibold">{{ authorName(comment) }}</span>
        <time class="text-dim" :datetime="isoTime(comment.createdAt)">{{ formatTime(comment.createdAt) }}</time>
        <span v-if="comment.editedAt" class="text-dim" :title="formatTime(comment.editedAt)">
          ({{ $t("modals.editCard.commentEdited") }})
        </span>
        <span class="ml-auto flex gap-1">
          <button
            v-if="comment.author === 'user' && editingId !== comment.id"
            type="button"
            class="icon-button comment-action size-7"
            :aria-label="$t('modals.editCard.commentEdit')"
            :title="$t('modals.editCard.commentEdit')"
            @click="startEditing(comment)"
          >
            <PhPencilSimple class="size-4" />
          </button>
          <button
            type="button"
            class="icon-button comment-action size-7"
            :aria-label="$t('modals.editCard.commentDelete')"
            :title="$t('modals.editCard.commentDelete')"
            @click="$emit('delete', comment.id)"
          >
            <PhTrash class="size-4" />
          </button>
        </span>
      </header>

      <form v-if="editingId === comment.id" class="flex flex-col gap-2" @submit.prevent="saveEdit">
        <textarea
          v-model="editedText"
          v-focus
          class="field comment-input"
          :aria-label="$t('modals.editCard.commentEdit')"
          :spellcheck="!settings.disableSpellcheck"
          :maxlength="maxCommentLength"
          rows="3"
          @keydown.enter.ctrl.exact.prevent="saveEdit"
          @keydown.enter.meta.exact.prevent="saveEdit"
          @keydown.esc.stop="editingId = null"
        />
        <div class="flex justify-end gap-2">
          <button type="button" class="quiet-button h-8 px-3" @click="editingId = null">
            {{ $t("general.cancelAction") }}
          </button>
          <button type="submit" class="primary-button h-8 px-3" :disabled="!hasText(editedText)">
            {{ $t("general.saveAction") }}
          </button>
        </div>
      </form>
      <!-- Rendered without raw HTML: markup typed in a comment shows as text -->
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-else class="comment-body" v-html="renderCommentMarkdown(comment.text)" />
    </article>

    <form class="flex flex-col gap-2" @submit.prevent="add">
      <textarea
        v-model="newText"
        class="field comment-input"
        :aria-label="$t('modals.editCard.commentAdd')"
        :placeholder="$t('modals.editCard.commentPlaceholder')"
        :spellcheck="!settings.disableSpellcheck"
        :maxlength="maxCommentLength"
        rows="2"
        @keydown.enter.ctrl.exact.prevent="add"
        @keydown.enter.meta.exact.prevent="add"
      />
      <button v-if="hasText(newText)" type="submit" class="primary-button h-8 self-end px-3">
        {{ $t("modals.editCard.commentSubmit") }}
      </button>
    </form>
  </section>
</template>

<script setup lang="ts">
import { maxCommentLength } from "@/agent/catalogue";
import type { CardComment } from "@/types/kanban-types";
import { agentDisplayName, renderCommentMarkdown } from "@/utils/comments";
import { PhPencilSimple, PhTrash } from "@phosphor-icons/vue";

const props = defineProps<{ comments: CardComment[] }>();
const emit = defineEmits<{
  add: [text: string];
  edit: [commentId: string, text: string];
  delete: [commentId: string];
}>();

const { t, locale } = useI18n();
const settings = useSettingsStore();

const time = (value: Date | string) => new Date(value).getTime() || 0;
const sorted = computed(() => [...props.comments].sort((a, b) => time(a.createdAt) - time(b.createdAt)));

const authorName = (comment: CardComment) =>
  comment.author === "user"
    ? t("modals.editCard.commentAuthorYou")
    : (agentDisplayName(comment.agentName) ?? t("modals.editCard.commentAuthorAgent"));

const isoTime = (value: Date | string) => new Date(value).toISOString();
const formatTime = (value: Date | string) =>
  new Date(value).toLocaleString(locale.value, { dateStyle: "medium", timeStyle: "short" });

const hasText = (text: string) => /\S/.test(text);

const newText = ref("");
const add = () => {
  if (!hasText(newText.value)) return;
  emit("add", newText.value.trim());
  newText.value = "";
};

const editingId = ref<string | null>(null);
const editedText = ref("");

const startEditing = (comment: CardComment) => {
  editedText.value = comment.text;
  editingId.value = comment.id;
};

const saveEdit = () => {
  const id = editingId.value;
  if (!id || !hasText(editedText.value)) return;
  editingId.value = null;
  const original = props.comments.find((comment) => comment.id === id);
  if (original && original.text !== editedText.value.trim()) emit("edit", id, editedText.value.trim());
};
</script>

<style scoped>
.comment {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 10px;
}

.comment-action {
  opacity: 0;
}

.comment:hover .comment-action,
.comment:focus-within .comment-action {
  opacity: 1;
}

.comment-input {
  width: 100%;
  padding: 8px 10px;
  resize: vertical;
}

.comment-body {
  overflow-wrap: anywhere;
  line-height: 1.5;
}

.comment-body :deep(p),
.comment-body :deep(ul),
.comment-body :deep(ol),
.comment-body :deep(pre),
.comment-body :deep(blockquote) {
  margin: 0.4em 0;
}

.comment-body :deep(> :first-child) {
  margin-top: 0;
}

.comment-body :deep(> :last-child) {
  margin-bottom: 0;
}

.comment-body :deep(ul) {
  padding-left: 1.4em;
  list-style: disc;
}

.comment-body :deep(ol) {
  padding-left: 1.4em;
  list-style: decimal;
}

.comment-body :deep(h1),
.comment-body :deep(h2),
.comment-body :deep(h3),
.comment-body :deep(h4),
.comment-body :deep(h5),
.comment-body :deep(h6) {
  margin: 0.5em 0 0.3em;
  font-weight: bold;
}

.comment-body :deep(code) {
  padding: 0.1em 0.3em;
  border-radius: 4px;
  background-color: var(--menu-hover);
  color: var(--accent-ink);
  font-family: ui-monospace, monospace;
  font-size: 0.9em;
}

.comment-body :deep(pre) {
  padding: 8px 10px;
  overflow-x: auto;
  border-radius: 8px;
  background-color: var(--bg-primary);
}

.comment-body :deep(pre code) {
  padding: 0;
  background: none;
  color: inherit;
}

.comment-body :deep(blockquote) {
  padding-left: 0.8em;
  border-left: 3px solid var(--border);
  color: var(--text-mid);
}

.comment-body :deep(hr) {
  margin: 0.6em 0;
  border-color: var(--border);
}
</style>
