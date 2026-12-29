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

    <article v-for="comment in sorted" :id="`comment-${comment.id}`" :key="comment.id" class="comment" :class="{ 'is-shown': shownId === comment.id }" tabindex="-1">
      <header class="flex items-start gap-2 text-[13px]">
        <div class="flex min-h-7 flex-1 flex-wrap items-center gap-x-2">
          <span class="inline-flex items-center gap-1 font-semibold">
            <PhRobot v-if="comment.author === 'agent'" class="size-3.5" aria-hidden="true" />{{ authorName(comment.author, comment.agentName) }}
          </span>
          <time class="text-dim" :datetime="isoTime(comment.createdAt)">{{ fullTime(comment.createdAt) }}</time>
          <span
            v-if="filesOf(comment).length > 0"
            class="text-dim inline-flex items-center gap-1"
            role="img"
            :aria-label="$t('components.kanban.card.attachments', filesOf(comment).length)"
            :title="$t('components.kanban.card.attachments', filesOf(comment).length)"
          >
            <PhPaperclip class="size-3.5" />{{ filesOf(comment).length }}
          </span>
          <span v-if="comment.editedAt" class="text-dim" :title="fullTime(comment.editedAt)">
            ({{ $t("modals.editCard.commentEdited") }})
          </span>
        </div>
        <span class="flex shrink-0 gap-1">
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
          <button type="submit" class="primary-button h-8 px-3" :disabled="!canSaveEdit">
            {{ $t("general.saveAction") }}
          </button>
        </div>
      </form>
      <!-- Rendered without raw HTML: markup typed in a comment shows as text -->
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-else-if="hasText(comment.text)" class="comment-body" v-html="renderCommentMarkdown(comment.text)" />
      <p v-else-if="filesOf(comment).length === 0" class="text-dim">{{ $t("components.attachments.noText") }}</p>

      <div v-if="filesOf(comment).length > 0" class="comment-files">
        <button
          v-for="attachment in filesOf(comment)"
          :key="attachment.id"
          type="button"
          :class="[isPicture(attachment) ? 'comment-image' : 'comment-file', { 'is-missing': isMissing(attachment) }]"
          :title="isMissing(attachment) ? `${attachment.name}: ${$t('components.attachments.missing')}` : attachment.name"
          @click="$emit('openAttachment', attachment.id)"
        >
          <AttachmentsThumb :attachment="attachment" @missing="missing.add(attachment.fileId)" />
          <span :class="isPicture(attachment) ? 'sr-only' : 'truncate'">{{ attachment.name }}</span>
          <span v-if="detailOf(attachment)" class="text-dim shrink-0 text-[12.5px]">{{ detailOf(attachment) }}</span>
        </button>
      </div>
    </article>

    <!-- Files pasted in here go to the comment: the card editor finds it by its class -->
    <form ref="composer" class="composer" @submit.prevent="add">
      <textarea
        ref="composerField"
        v-model="unsent.text"
        class="composer-field"
        :aria-label="$t('modals.editCard.commentAdd')"
        :placeholder="$t('modals.editCard.commentPlaceholder')"
        :spellcheck="!settings.disableSpellcheck"
        :maxlength="maxCommentLength"
        :readonly="unsent.isSending"
        rows="2"
        @keydown.enter.ctrl.exact.prevent="add"
        @keydown.enter.meta.exact.prevent="add"
      />
      <ul v-if="unsent.drafts.length > 0" class="drafts">
        <li v-for="draft in unsent.drafts" :key="draft.key" class="draft" :class="{ 'is-failed': draft.reason }">
          <span class="draft-icon"><component :is="iconOf(draft)" class="size-[17px]" aria-hidden="true" /></span>
          <span class="truncate text-[13px]" :title="sourceName(draft.source)">{{ sourceName(draft.source) }}</span>
          <button
            type="button"
            class="icon-button size-[26px]"
            :aria-label="$t('components.attachments.removeDraft', { name: sourceName(draft.source) })"
            :disabled="draft.isSending"
            @click="removeDraft(draft.key)"
          >
            <PhX class="size-4" />
          </button>
        </li>
      </ul>
      <template v-for="draft in unsent.drafts" :key="draft.key">
        <p v-if="draft.reason" role="alert" class="text-danger px-3 text-[13px] [overflow-wrap:anywhere]">
          {{ sourceName(draft.source) }}: {{ $t(`components.attachments.failed.${draft.reason}`) }}
        </p>
      </template>
      <div class="flex min-h-[42px] items-center justify-between px-[7px] py-[5px]">
        <button
          type="button"
          class="icon-button size-[30px]"
          :aria-label="$t('components.attachments.attachToComment')"
          :title="$t('components.attachments.attachToComment')"
          @click="pickDrafts"
        >
          <PhPaperclip class="size-[17px]" />
        </button>
        <button
          v-if="canSend"
          type="submit"
          class="primary-button send flex h-8 items-center gap-2 px-3"
          :disabled="unsent.isSending"
          :aria-busy="unsent.isSending"
        >
          <PhCircleNotch v-if="unsent.isSending" class="size-4 animate-spin" aria-hidden="true" />
          {{ $t("modals.editCard.commentSubmit") }}
        </button>
      </div>
    </form>
  </section>
</template>

<script setup lang="ts">
import type { FailedCopy } from "@/composables/useFileCopies";
import type { Attachment, Card, CardComment } from "@/types/kanban-types";
import { sourceName, type FileSource } from "@/utils/attachmentFiles";
import { commentAttachments, fileKind, formatSize } from "@/utils/attachments";
import { renderCommentMarkdown } from "@/utils/commentMarkdown";
import { hasCommentText as hasText, maxCommentLength, sortComments } from "@/utils/comments";
import { generateUniqueID } from "@/utils/idGenerator";
import { PhCircleNotch, PhPaperclip, PhPencilSimple, PhRobot, PhTrash, PhX } from "@phosphor-icons/vue";
import { open as openDialog } from "@tauri-apps/plugin-dialog";

/**
 * Says how sending went. The comment was added unless a file failed or was cancelled.
 * Returns false when its box is no longer on screen, so the user has to be told another way.
 */
export type CommentDone = (problems: { failed: FailedCopy[]; cancelled: FileSource[] }) => boolean;

const props = defineProps<{ card: Card }>();
const emit = defineEmits<{
  add: [text: string, sources: FileSource[], done: CommentDone];
  edit: [commentId: string, text: string];
  delete: [commentId: string];
  openAttachment: [id: string];
}>();

const { locale } = useI18n();
const { authorName, fullTime } = useAttachmentText();
const settings = useSettingsStore();

const sorted = computed(() => sortComments(props.card.comments ?? []));

const isoTime = (value: Date | string) => new Date(value).toISOString();

// By file ID, as a located file gets a new one
const missing = ref(new Set<string | undefined>());
const isMissing = ({ fileId }: Attachment) => missing.value.has(fileId);
const isImage = (attachment: Attachment) => fileKind(attachment) === "image";
const isPicture = (attachment: Attachment) => isImage(attachment) && !isMissing(attachment);
/** Images first, then the rest, each in the order they were added. */
const filesOf = (comment: CardComment) => {
  const files = commentAttachments(props.card, comment.id);
  return [...files.filter(isImage), ...files.filter((file) => !isImage(file))];
};
const detailOf = (attachment: Attachment) => {
  if (attachment.kind === "link") return new URL(attachment.url!).host;
  return isPicture(attachment) || !attachment.size ? "" : formatSize(attachment.size, locale.value);
};

const shownId = ref<string | null>(null);
const { start: hideRingLater } = useTimeoutFn(() => (shownId.value = null), 2000, { immediate: false });
/** Scrolls to a comment, focuses it, and points it out for a moment. */
const show = (id: string) => {
  const comment = document.getElementById(`comment-${id}`);
  if (!comment) return;
  comment.scrollIntoView({ block: "center" });
  comment.focus({ preventScroll: true });
  shownId.value = id;
  hideRingLater();
};
/**
 * Writing a comment. What isn't sent yet belongs to its card: opening another card in the editor
 * shows that one's, and coming back brings this one's back.
 */
interface Draft {
  key: string;
  source: FileSource;
  isSending?: boolean;
  /** Why it couldn't be copied. */
  reason?: FailedCopy["reason"];
}
interface Unsent {
  text: string;
  drafts: Draft[];
  isSending: boolean;
}

const unsentByCard = ref<Record<string, Unsent>>({});
watch(
  () => props.card.id!,
  (id) => (unsentByCard.value[id] ??= { text: "", drafts: [], isSending: false }),
  { immediate: true },
);
const unsent = computed(() => unsentByCard.value[props.card.id!]!);
const canSend = computed(() => hasText(unsent.value.text) || unsent.value.drafts.length > 0);
/** Whether files would be lost by closing. Those being sent wouldn't. */
const hasDrafts = () => Object.values(unsentByCard.value).some(({ drafts }) => drafts.some(({ isSending }) => !isSending));

const iconOf = ({ source }: Draft) => kindIcons[fileKind({ kind: "file", fileName: sourceName(source) })];

const composer = ref<HTMLFormElement | null>(null);
const composerField = ref<HTMLTextAreaElement | null>(null);
const focus = () => composerField.value?.focus();

const addDrafts = async (sources: FileSource[]) => {
  unsent.value.drafts.push(...sources.map((source) => ({ key: generateUniqueID(), source })));
  await nextTick();
  focus();
  composer.value?.scrollIntoView({ block: "nearest" });
};
const removeDraft = (key: string) => {
  unsent.value.drafts = unsent.value.drafts.filter((draft) => draft.key !== key);
  focus();
};
const pickDrafts = async () => {
  const paths = await openDialog({ multiple: true });
  if (paths?.length) addDrafts(paths.map((path) => ({ path })));
};

let isUnmounted = false;
onBeforeUnmount(() => (isUnmounted = true));

const add = () => {
  const box = unsent.value;
  if (!canSend.value || box.isSending) return;
  const cardId = props.card.id;
  const sent = [...box.drafts];
  for (const draft of sent) {
    draft.isSending = true;
    delete draft.reason;
  }
  box.isSending = true;

  // The page copies the files, so the comment is still added if the card is closed meanwhile
  emit("add", box.text.trim(), sent.map(({ source }) => source), ({ failed, cancelled }) => {
    box.isSending = false;
    const isAdded = failed.length === 0 && cancelled.length === 0;
    if (isAdded) box.text = "";
    // Files added since then stay, for the next comment
    box.drafts = box.drafts.filter((draft) => !sent.includes(draft) || (!isAdded && !cancelled.includes(draft.source)));
    for (const draft of sent) {
      draft.isSending = false;
      draft.reason = failed.find(({ source }) => source === draft.source)?.reason;
    }
    return !isUnmounted && props.card.id === cardId;
  });
};

defineExpose({ show, addDrafts, hasDrafts, focus });

const editingId = ref<string | null>(null);
const editedText = ref("");

const startEditing = (comment: CardComment) => {
  editedText.value = comment.text;
  editingId.value = comment.id;
};

/** A comment needs text, unless it has files. */
const canSaveEdit = computed(
  () => hasText(editedText.value) || (!!editingId.value && commentAttachments(props.card, editingId.value).length > 0),
);

const saveEdit = () => {
  const id = editingId.value;
  if (!id || !canSaveEdit.value) return;
  editingId.value = null;
  const original = props.card.comments?.find((comment) => comment.id === id);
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
  transition: box-shadow var(--motion-medium) ease-out;
}

.comment:focus {
  outline: none;
}

.comment.is-shown {
  box-shadow: 0 0 0 2px var(--accent);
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

.comment-files {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 4px;
}

.comment-image {
  width: 148px;
  max-width: 100%;
  height: 96px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.comment-file {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(300px, 100%);
  height: 36px;
  padding: 0 11px;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.comment-image:hover,
.comment-file:hover {
  border-color: var(--accent);
}

.comment-file.is-missing {
  border-style: dashed;
  color: var(--danger);
}

.comment-files .thumb {
  border: 0;
  background: none;
}

.comment-image .thumb {
  width: 100%;
  height: 100%;
  border-radius: 0;
}

.comment-file .thumb {
  width: 17px;
  height: 17px;
  border-radius: 0;
}

.comment-file .thumb :deep(svg) {
  width: 17px;
  height: 17px;
}

.composer {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 10px;
}

.composer:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.composer-field {
  width: 100%;
  min-height: 58px;
  padding: 9px 12px;
  background: none;
  outline: none;
  resize: vertical;
}

.composer-field::placeholder {
  color: var(--text-dim);
}

.composer-field:read-only,
.send:disabled {
  opacity: 0.6;
}

.drafts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 4px 12px;
}

.draft {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(260px, 100%);
  padding: 4px 4px 4px 5px;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.draft-icon {
  display: grid;
  flex-shrink: 0;
  width: 38px;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 5px;
  background-color: var(--bg-primary);
  color: var(--text-mid);
  place-items: center;
}

.draft.is-failed,
.draft.is-failed .draft-icon {
  border-style: dashed;
  color: var(--danger);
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
