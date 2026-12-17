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
  <section class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center gap-x-3">
      <h3 class="flex-1 font-semibold">{{ $t("modals.editCard.descriptionTitle") }}</h3>
      <div v-if="editor" class="flex flex-wrap" role="toolbar" :aria-label="$t('modals.editCard.formatting')">
        <button
          v-for="tool in tools"
          :key="tool.name"
          type="button"
          class="tool"
          :class="{ 'is-active': editor.isActive(tool.active) }"
          :aria-label="$t(`modals.editCard.format.${tool.name}`)"
          :aria-pressed="editor.isActive(tool.active)"
          :title="$t(`modals.editCard.format.${tool.name}`)"
          @mousedown.prevent
          @click="tool.run(editor.chain().focus()).run()"
        >
          <component :is="tool.icon" class="size-[17px]" />
        </button>
      </div>
    </div>
    <div class="relative">
      <p v-if="editor?.isEmpty" class="text-dim pointer-events-none absolute left-4 top-[13px] z-10 leading-[22px]">
        {{ $t("modals.editCard.descriptionPlaceholder") }}
      </p>
      <editor-content :editor="editor" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ChainedCommands } from "@tiptap/core";
import type { Component } from "vue";
import { EditorContent, useEditor, type Editor } from "@tiptap/vue-3";
import { descriptionExtensions } from "@/utils/descriptionEditor";
import {
  PhCode,
  PhFileCode,
  PhListBullets,
  PhListNumbers,
  PhTextAlignCenter,
  PhTextAlignJustify,
  PhTextAlignLeft,
  PhTextAlignRight,
  PhTextB,
  PhTextItalic,
  PhTextStrikethrough,
} from "@phosphor-icons/vue";

const props = defineProps<{ description: string }>();
const emit = defineEmits<{ save: [description: string] }>();

const { t } = useI18n();
const settings = useSettingsStore();

interface Tool {
  name: string;
  icon: Component;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  active: any;
  run: (chain: ChainedCommands) => ChainedCommands;
}

const align = (side: string, icon: Component): Tool => ({
  name: `align-${side}`,
  icon,
  active: { textAlign: side },
  run: (chain) => chain.setTextAlign(side),
});

const tools: Tool[] = [
  { name: "bold", icon: PhTextB, active: "bold", run: (chain) => chain.toggleBold() },
  { name: "italic", icon: PhTextItalic, active: "italic", run: (chain) => chain.toggleItalic() },
  { name: "strike", icon: PhTextStrikethrough, active: "strike", run: (chain) => chain.toggleStrike() },
  { name: "bullets", icon: PhListBullets, active: "bulletList", run: (chain) => chain.toggleBulletList() },
  { name: "numbers", icon: PhListNumbers, active: "orderedList", run: (chain) => chain.toggleOrderedList() },
  { name: "code", icon: PhCode, active: "code", run: (chain) => chain.toggleCode() },
  { name: "codeBlock", icon: PhFileCode, active: "codeBlock", run: (chain) => chain.toggleCodeBlock() },
  align("left", PhTextAlignLeft),
  align("center", PhTextAlignCenter),
  align("right", PhTextAlignRight),
  align("justify", PhTextAlignJustify),
];

// Whether I have typed since the last save, that is, I am mid-edit
let changed = false;
const html = (editor: Editor) => (editor.isEmpty ? "" : editor.getHTML());

const editor = useEditor({
  content: props.description,
  extensions: descriptionExtensions(),
  editorProps: {
    attributes: {
      "aria-label": t("modals.editCard.descriptionTitle"),
      role: "textbox",
      "aria-multiline": "true",
      spellcheck: String(!settings.disableSpellcheck),
    },
  },
  onUpdate: () => {
    changed = true;
  },
  onBlur: ({ editor }) => {
    if (!changed) return;
    changed = false;
    emit("save", html(editor));
  },
});

// The description can change from outside while the editor is open, as when
// an agent edits it. Show the new text unless I am mid-edit, so that my next
// save builds on it instead of writing my stale copy over it.
watch(
  () => props.description,
  (description) => {
    const current = editor.value;
    if (!current || changed || description === html(current)) return;
    const { from, to } = current.state.selection;
    current.commands.setContent(description, false);
    if (current.isFocused) current.commands.setTextSelection({ from, to });
  },
);
</script>

<style scoped>
.tool {
  display: grid;
  width: 30px;
  height: 30px;
  border-radius: 7px;
  color: var(--text-mid);
  place-items: center;
}

.tool:hover {
  background-color: var(--menu-hover);
}

.tool.is-active {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}
</style>

<style>
.tiptap h1 {
  font-size: larger;
  font-weight: bold;
  margin-bottom: 4px;
}

.tiptap h2 {
  font-size: medium;
  font-weight: bold;
}

.tiptap.ProseMirror {
  min-height: 160px;
  padding: 13px 16px;
  border-radius: 10px;
  background-color: var(--bg-primary);
  line-height: 22px;
  overflow-wrap: anywhere;
}

.tiptap.ProseMirror:focus {
  outline: 2px solid var(--accent);
}

.tiptap p + p {
  margin-top: 6px;
}

.tiptap ul {
  padding: 0 1.3rem;
}

.tiptap ol {
  list-style: decimal;
  padding: 0 1.6rem;
}

.tiptap h1,
.tiptap h2,
.tiptap h3,
.tiptap h4,
.tiptap h5,
.tiptap h6 {
  line-height: 1.1;
}

.tiptap code {
  padding: 1px 4px;
  border-radius: 4px;
  background-color: var(--menu-hover);
  color: var(--accent-ink);
}

.tiptap pre {
  background: #0d0d0d;
  color: #fff;
  font-family: ui-monospace, monospace;
  padding: 0.75rem 1rem;
  margin: 1rem 0;
  border-radius: 0.5rem;
}

.tiptap pre code {
  color: inherit;
  padding: 0;
  background: none;
  font-size: 0.8rem;
}

.tiptap img {
  max-width: 100%;
  height: auto;
}

.tiptap hr {
  margin: 1rem 0;
}

.tiptap blockquote {
  padding-left: 1rem;
  border-left: 2px solid var(--text-dim-2);
}

.tiptap ul {
  list-style-type: disc;
}
</style>
