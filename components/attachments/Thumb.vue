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
  <span class="thumb" :class="{ 'is-missing': missing }">
    <!-- `loading` must stay before `src`: Vue sets attributes in this order, and WebKit starts loading at `src` -->
    <!-- eslint-disable-next-line vue/attributes-order -->
    <img v-if="src && !missing" loading="lazy" decoding="async" :src="src" alt="" @error="failed = true">
    <component :is="missing ? PhFileDashed : icon" v-else class="size-[22px]" aria-hidden="true" />
  </span>
</template>

<script setup lang="ts">
import type { Attachment } from "@/types/kanban-types";
import { existingFileUrl } from "@/utils/attachmentFiles";
import { fileKind } from "@/utils/attachments";
import { PhFileDashed } from "@phosphor-icons/vue";

const props = defineProps<{ attachment: Attachment }>();
const emit = defineEmits<{ missing: [] }>();

const kind = computed(() => fileKind(props.attachment));
const icon = computed(() => kindIcons[kind.value]);

const src = ref("");
const missing = ref(false);
// An image that can't be shown is not missing: it falls back to its icon
const failed = ref(false);

watch(
  () => [props.attachment.fileId, props.attachment.fileName] as const,
  async () => {
    failed.value = false;
    if (props.attachment.kind === "link") return;
    const url = await existingFileUrl(props.attachment);
    missing.value = !url;
    if (missing.value) emit("missing");
    else src.value = kind.value === "image" ? url : "";
  },
  { immediate: true },
);
watch(failed, (bad) => bad && (src.value = ""));
</script>

<style scoped>
.thumb {
  display: grid;
  flex-shrink: 0;
  width: 58px;
  height: 44px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 7px;
  background-color: var(--bg-primary);
  color: var(--text-mid);
  place-items: center;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top left;
}

.thumb.is-missing {
  border-style: dashed;
  color: var(--danger);
}
</style>
