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
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center gap-1.5" @mousedown.prevent>
      <span
        v-for="tag in tags"
        :key="tag.id"
        class="chip"
        :style="{ backgroundColor: colorsOf(tag).background, color: colorsOf(tag).text }"
      >
        <span class="truncate">{{ tag.text }}</span>
        <button
          type="button"
          :aria-label="$t('modals.editCard.tagRemove', { tagName: tag.text })"
          @click="$emit('update', tags.filter((other) => other !== tag))"
        >
          <PhX weight="bold" class="size-3" />
        </button>
      </span>
      <button v-if="!open" type="button" class="add-tag" @click="open = true">
        {{ $t("modals.editCard.tagAdd") }}
      </button>
    </div>

    <div v-if="open" class="tag-list" @focusout="onFocusOut">
      <input
        v-model="text"
        v-focus
        class="w-full border-b bg-transparent px-3 py-2"
        role="combobox"
        aria-expanded="true"
        aria-controls="tag-options"
        :aria-activedescendant="active >= 0 ? `tag-option-${active}` : undefined"
        :aria-label="$t('modals.editCard.tagAdd')"
        :placeholder="$t('modals.editCard.tagSearch')"
        maxlength="200"
        type="text"
        @keydown.enter.prevent="!$event.isComposing && options[active] && choose(options[active]!)"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
      >
      <!-- Pressing the mouse here must not take focus from the field, which would close the list -->
      <div id="tag-options" class="custom-scrollbar max-h-44 overflow-y-auto p-1.5" role="listbox" @mousedown.prevent>
        <div
          v-for="(option, index) in options"
          :id="`tag-option-${index}`"
          :key="option.tag?.id ?? 'new'"
          class="tag-option"
          :class="{ 'is-active': index === active }"
          role="option"
          :aria-selected="index === active"
          @mousemove="active = index"
          @click="choose(option)"
        >
          <KanbanTagDisplay v-if="option.tag" :tag="option.tag" />
          <span v-else class="truncate">{{ $t("modals.editCard.tagCreate", { tagName: text.trim() }) }}</span>
        </div>
        <p v-if="options.length === 0" class="text-dim px-2 py-1.5 text-[13px]">
          {{ $t("modals.editCard.tagsEmpty") }}
        </p>
      </div>
      <button
        v-if="boardTags.length > 0"
        type="button"
        class="edit-tags"
        @mousedown.prevent
        @click="$emit('editBoardTags')"
      >
        {{ $t("modals.editCard.tagsEdit") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Tag } from "@/types/kanban-types";
import { createTag, findMatchingTag } from "@/utils/cardTags";
import { tagColors } from "@/utils/tint";
import { PhX } from "@phosphor-icons/vue";

const props = defineProps<{ tags: Tag[]; boardTags: Tag[] }>();

const emit = defineEmits<{
  update: [tags: Tag[]];
  create: [tag: Tag];
  editBoardTags: [];
}>();

const afterClick = useAfterClick();
const tokens = useThemeTokens();
const colorsOf = (tag: Tag) => tagColors(tag.color, tokens.value);

const open = ref(false);
const text = ref("");
const active = ref(-1);

/** A board tag, or null for "create a new one". */
type Option = { tag: Tag | null };

const options = computed<Option[]>(() => {
  const search = text.value.trim();
  const found = props.boardTags
    .filter((tag) => !props.tags.some((used) => used.text === tag.text))
    .filter((tag) => tag.text.toLowerCase().includes(search.toLowerCase()))
    .map((tag) => ({ tag }));
  const exists = [...props.boardTags, ...props.tags].some((tag) => tag.text === search);
  return search && !exists ? [...found, { tag: null }] : found;
});

// Enter picks what the typed text means, unless another option is chosen
watch(text, () => {
  const match = findMatchingTag(text.value, props.boardTags);
  active.value = text.value.trim() ? options.value.findIndex(({ tag }) => tag === match) : -1;
});

const move = async (step: number) => {
  const count = options.value.length;
  if (count === 0) return;
  active.value = active.value === -1 && step < 0 ? count - 1 : (active.value + step + count) % count;
  await nextTick();
  document.getElementById(`tag-option-${active.value}`)?.scrollIntoView({ block: "nearest" });
};

const add = (boardTag: Tag | null) => {
  const tag = boardTag ?? createTag(text.value);
  text.value = "";
  if (props.tags.some((used) => used.text === tag.text)) return;
  if (!boardTag) emit("create", { ...tag });
  emit("update", [...props.tags, { ...tag }]);
};

const choose = ({ tag }: Option) => {
  add(tag);
  active.value = -1;
};

// Leaving the field keeps a typed tag, also when the whole editor closes
const onFocusOut = (event: FocusEvent) => {
  const next = event.relatedTarget as Node | null;
  if (!open.value || (event.currentTarget as HTMLElement).contains(next)) return;
  // Switching to another app is not leaving
  if (!document.hasFocus()) return;
  afterClick(() => {
    if (text.value.trim()) add(findMatchingTag(text.value, props.boardTags));
    open.value = false;
  });
};
</script>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  height: 28px;
  padding: 0 4px 0 9px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 600;
}

.chip button {
  display: grid;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin-left: 2px;
  border-radius: 5px;
  place-items: center;
}

.chip button:hover {
  background-color: color-mix(in srgb, currentColor 18%, transparent);
}

.add-tag {
  height: 28px;
  padding: 0 9px;
  border: 1px dashed var(--text-dim);
  border-radius: 7px;
  color: var(--text-mid);
  font-size: 13px;
}

.add-tag:hover {
  background-color: var(--surface-hover);
}

.tag-list {
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 10px;
  background-color: var(--surface-card);
}

.tag-list input {
  border-color: var(--border);
}

.tag-list input:focus-visible {
  outline: none;
}

.tag-list:has(input:focus) {
  border-color: var(--accent);
}

.tag-list input::placeholder {
  color: var(--text-dim);
}

.tag-option {
  display: flex;
  align-items: center;
  min-height: 32px;
  padding: 0 8px;
  border-radius: 7px;
  cursor: pointer;
}

.tag-option.is-active {
  background-color: var(--menu-hover);
}

.edit-tags {
  width: 100%;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
  color: var(--text-mid);
  font-size: 13px;
  text-align: left;
}

.edit-tags:hover {
  background-color: var(--menu-hover);
}
</style>
