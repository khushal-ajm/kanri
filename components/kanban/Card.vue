<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, Khusyasy, PwshLab, jynxbt, tareqdayya, qunm00 -->
<!-- -->
<!-- SPDX-License-Identifier: Apache-2.0 -->
<!--
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
-->

<template>
  <ContextMenuRoot>
    <ContextMenuTrigger as-child>
      <div
        ref="cardElement"
        class="kanban-card"
        :class="isDivider ? 'is-divider' : 'is-card'"
        :style="cardStyle"
        :aria-label="isDivider ? $t('components.kanban.card.divider') : card.name"
        role="group"
        tabindex="0"
        @click="open"
        @keydown.enter.self.prevent="open"
      >
        <!-- `loading` must stay before `src`: Vue sets attributes in this order, and WebKit starts loading at `src` -->
        <!-- eslint-disable vue/attributes-order -->
        <img
          v-if="coverUrl"
          class="card-cover"
          loading="lazy"
          decoding="async"
          :src="coverUrl"
          alt=""
          draggable="false"
          @error="onCoverError"
        >
        <!-- eslint-enable vue/attributes-order -->
        <textarea
          v-if="isRenaming"
          ref="nameInput"
          v-model="newName"
          v-focus
          class="no-drag w-full resize-none overflow-hidden bg-transparent font-medium outline-none"
          :aria-label="$t('components.kanban.card.rename')"
          :spellcheck="!settings.disableSpellcheck"
          maxlength="1000"
          rows="1"
          @click.stop
          @blur="saveName"
          @keydown.enter.prevent="saveName"
          @keydown.esc.stop="stopRenaming"
        />
        <hr v-else-if="isDivider" class="w-full">
        <p v-else class="card-name"><KanbanFilterHighlight :text="card.name" :terms="terms" /></p>
        <p v-if="reason" class="match-reason"><KanbanFilterHighlight :text="reason" :terms="terms" /></p>

        <div v-if="card.tags?.length" class="flex w-full flex-wrap gap-[0.35em]">
          <button
            v-for="tag in card.tags"
            :key="tag.id"
            type="button"
            class="filter-value max-w-full rounded-md"
            :aria-label="$t('components.kanban.filter.filterByTag', { name: tag.text })"
            :aria-pressed="isSelected(conditions, 'tag', tagKey(tag))"
            :title="$t('components.kanban.filter.filterByTag', { name: tag.text })"
            @click.stop="filter.toggle('tag', tagKey(tag))"
          >
            <KanbanTagDisplay class="block" :tag="tag" :surface="colors.background" />
          </button>
        </div>

        <div v-if="hasDetails" class="card-details">
          <span v-if="card.number" class="card-number">#{{ card.number }}</span>
          <button
            v-for="field in fields"
            :key="field.field"
            type="button"
            class="filter-value -m-1 rounded-md p-1"
            :aria-label="filterLabel(field.label)"
            :aria-pressed="isSelected(conditions, field.field, field.value)"
            :title="filterLabel(field.label)"
            @click.stop="filter.toggle(field.field, field.value)"
          >
            <component :is="field.icon" weight="bold" class="size-[1.2em]" aria-hidden="true" :style="{ color: field.color }" />
          </button>
          <PhTextAlignLeft
            v-if="hasDescription"
            class="size-[1.2em]"
            role="img"
            :aria-label="$t('components.kanban.card.hasDescription')"
          />

          <span v-if="taskCount > 0" class="card-detail">
            <PhCheck v-if="finishedCount === taskCount" weight="bold" class="size-[1.15em]" />
            <svg v-else aria-hidden="true" class="size-[1.15em]" viewBox="0 0 16 16" fill="none" stroke-width="2.4">
              <circle cx="8" cy="8" r="6" stroke="currentColor" opacity="0.3" />
              <circle
                v-if="finishedCount > 0"
                cx="8"
                cy="8"
                r="6"
                class="stroke-accent-ink"
                pathLength="100"
                :stroke-dasharray="`${(finishedCount / taskCount) * 100} 100`"
                transform="rotate(-90 8 8)"
              />
            </svg>
            {{ finishedCount }}/{{ taskCount }}
          </span>

          <span
            v-if="commentCount > 0"
            class="card-detail"
            role="img"
            :aria-label="$t('components.kanban.card.comments', commentCount)"
            :title="$t('components.kanban.card.comments', commentCount)"
          >
            <PhChatCircle class="size-[1.15em]" aria-hidden="true" />
            <span aria-hidden="true">{{ commentCount }}</span>
          </span>
          <span
            v-if="attachmentCount > 0"
            class="card-detail"
            role="img"
            :aria-label="$t('components.kanban.card.attachments', attachmentCount)"
            :title="$t('components.kanban.card.attachments', attachmentCount)"
          >
            <PhPaperclip class="size-[1.15em]" aria-hidden="true" />
            <span aria-hidden="true">{{ attachmentCount }}</span>
          </span>
          <span
            v-if="card.blockedBy?.length"
            class="card-detail"
            role="img"
            :aria-label="$t('components.kanban.card.blockedBy', card.blockedBy.length)"
            :title="card.blockedBy.map((n) => `#${n}`).join(', ')"
          >
            <PhLockSimple class="size-[1.15em]" aria-hidden="true" />
            <span aria-hidden="true">{{ card.blockedBy.length }}</span>
          </span>
          <span
            v-if="card.parent"
            class="card-detail"
            role="img"
            :aria-label="$t('components.kanban.card.childOf', { number: card.parent })"
            :title="$t('components.kanban.card.childOf', { number: card.parent })"
          >
            <PhTreeStructure class="size-[1.15em]" aria-hidden="true" />
            <span aria-hidden="true">#{{ card.parent }}</span>
          </span>

          <span v-if="card.dueDate" class="card-detail" :class="{ 'is-overdue': overdue }">
            <PhCheck v-if="card.isDueDateCompleted" weight="bold" class="size-[1.15em]" />
            <PhClock v-else class="size-[1.15em]" />
            {{ overdue ? $t("components.kanban.card.overdue", { date: dueDateText }) : dueDateText }}
          </span>
        </div>

        <p v-if="filter.isKept(card)" class="flex items-start gap-[0.4em] text-[0.9em]" :style="{ color: colors.textMid }">
          <PhFunnel class="mt-[0.2em] size-[1.1em] shrink-0" />{{ $t("components.kanban.filter.kept") }}
        </p>

        <div v-if="!isDivider && !isRenaming" class="card-actions no-drag" @click.stop>
          <button
            type="button"
            :aria-label="$t('components.kanban.card.rename')"
            :title="$t('components.kanban.card.rename')"
            @click="startRenaming"
          >
            <PhPencilSimple class="size-4" />
          </button>
          <button
            type="button"
            :aria-label="$t('components.kanban.card.more')"
            :title="$t('components.kanban.card.more')"
            @click="openMenu"
          >
            <PhDotsThree weight="bold" class="size-[18px]" />
          </button>
        </div>
      </div>
    </ContextMenuTrigger>
    <ContextMenuPortal to=".default-layout">
      <ContextMenuContent :class="contextMenuClass" @close-auto-focus="keepRenameFocus">
        <ContextMenuItem v-if="!isDivider" class="menu-item" @select="startRenaming">
          <PhPencilSimple />{{ $t("general.renameAction") }}
        </ContextMenuItem>
        <KanbanMoveTo :card="card" />
        <ContextMenuItem class="menu-item" @select="$emit('duplicateCard', card.id)">
          <PhCopy />{{ $t("general.duplicateAction") }}
        </ContextMenuItem>
        <div class="menu-separator" />
        <ContextMenuItem class="menu-item is-danger" @select="$emit('removeCard', card.id)">
          <PhTrash />{{ $t("general.deleteAction") }}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenuPortal>
  </ContextMenuRoot>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";
import { boardFilterKey } from "@/composables/useBoardFilter";
import { existingFileUrl } from "@/utils/attachmentFiles";
import { fileKind } from "@/utils/attachments";
import { CARD_PRIORITIES, CARD_TYPES } from "@/utils/cardFields";
import { isSelected, matchedLine, tagKey } from "@/utils/cardFilter";
import { isDivider as isDividerCard } from "@/utils/cardValues";
import { ensureReadable } from "@/utils/contrast";
import { formatCountdown, formatDueDate, isOverdue } from "@/utils/dueDate";
import { cardColors } from "@/utils/tint";
import {
  PhChatCircle,
  PhCheck,
  PhClock,
  PhCopy,
  PhDotsThree,
  PhFunnel,
  PhLockSimple,
  PhPaperclip,
  PhPencilSimple,
  PhTextAlignLeft,
  PhTrash,
  PhTreeStructure,
} from "@phosphor-icons/vue";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuPortal,
  ContextMenuRoot,
  ContextMenuTrigger,
} from "radix-vue";

const props = defineProps<{
  card: Card;
}>();

const emit = defineEmits<{
  (e: "disableDragging"): void;
  (e: "enableDragging"): void;
  (e: "openEditCardModal", card: Card): void;
  (e: "removeCard", id: string | undefined): void;
  (e: "setCardName", cardId: string | undefined, name: string): void;
  (e: "duplicateCard", cardId: string | undefined): void;
}>();

const { t, locale } = useI18n();
const settings = useSettingsStore();
const tokens = useThemeTokens();
const { contextMenuClass } = useContextMenuClasses();

const cardElement = ref<HTMLElement | null>(null);

const filter = inject(boardFilterKey)!;
const conditions = computed(() => filter.filter.value.conditions);
const terms = computed(() => filter.query.value.terms);
const reason = computed(() => matchedLine(props.card, terms.value));
const filterLabel = (value: string) => t("components.kanban.filter.filterByValue", { value });

const isDivider = computed(() => isDividerCard(props.card));

const colors = computed(() => cardColors(props.card.color, tokens.value));
const cardStyle = computed(() => ({
  "--card-background": isDivider.value ? "transparent" : colors.value.background,
  "--card-details": colors.value.textMid,
  color: colors.value.text,
}));

const fields = computed(() => {
  const { background, text } = colors.value;
  const type = CARD_TYPES.find(({ value }) => value === props.card.type);
  const priority = CARD_PRIORITIES.find(({ value }) => value === props.card.priority);
  return [
    type && { ...type, field: "type" as const, label: t(`modals.editCard.types.${type.value}`) },
    priority && { ...priority, field: "priority" as const, label: t("components.kanban.card.priority", { priority: t(`modals.editCard.priorities.${priority.value}`) }) },
  ]
    .filter((field) => !!field)
    .map(({ field, value, icon, color, label }) => ({ field, value, icon, label, color: ensureReadable(color, text, [background], 3) }));
});

const hasDescription = computed(() =>
  /\S/.test((props.card.description ?? "").replace(/<\/?p[^>]*>|<br[^>]*>/g, ""))
);

const taskCount = computed(() => props.card.tasks?.length ?? 0);
const finishedCount = computed(() => props.card.tasks?.filter((task) => task.finished).length ?? 0);
const commentCount = computed(() => props.card.comments?.length ?? 0);

const attachmentCount = computed(() => props.card.attachments?.length ?? 0);

const cover = computed(() => {
  if (isDivider.value) return undefined;
  const attachment = props.card.attachments?.find(({ id }) => id === props.card.coverId);
  return attachment && fileKind(attachment) === "image" ? attachment : undefined;
});
// Empty while there is no cover to show. Looked up again only when the cover's file changes.
const coverUrl = ref("");
watch(
  () => cover.value?.fileId,
  async (fileId) => {
    const attachment = cover.value;
    let url = "";
    try {
      if (attachment) url = await existingFileUrl(attachment);
    } catch (error) {
      console.warn("Could not look for a card cover:", error);
    }
    // The cover may have changed again meanwhile
    if (cover.value?.fileId === fileId) coverUrl.value = url;
  },
  { immediate: true },
);

// A late error may be from a picture the cover showed before
const onCoverError = (event: Event) => {
  if ((event.target as HTMLImageElement).getAttribute("src") === coverUrl.value) coverUrl.value = "";
};

// Keeps "in 5 minutes" and overdue dates right while the board stays open
const now = useNow({ interval: 60_000 });
const overdue = computed(
  () => !!props.card.dueDate && !props.card.isDueDateCompleted && isOverdue(props.card.dueDate, now.value)
);
const dueDateText = computed(() => {
  if (!props.card.dueDate) return "";
  const format = props.card.isDueDateCounterRelative ? formatCountdown : formatDueDate;
  return format(props.card.dueDate, locale.value, now.value);
});

const hasDetails = computed(
  () =>
    !isDivider.value &&
    (!!props.card.number || fields.value.length > 0 || hasDescription.value || taskCount.value > 0 || !!props.card.dueDate || commentCount.value > 0 ||
      attachmentCount.value > 0 || !!props.card.blockedBy?.length || !!props.card.parent)
);

const open = () => {
  if (!isRenaming.value && !isDivider.value) emit("openEditCardModal", props.card);
};

// Opens the right-click menu, so both ways lead to the same one
const openMenu = (event: MouseEvent) => {
  const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
  cardElement.value?.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: left, clientY: bottom + 4 })
  );
};

const isRenaming = ref(false);
const { textarea: nameInput, input: newName } = useTextareaAutosize();

const startRenaming = () => {
  newName.value = props.card.name;
  isRenaming.value = true;
  emit("disableDragging");
};

// The closing menu holds focus until now and would then give it to the card
const keepRenameFocus = (event: Event) => {
  if (!isRenaming.value) return;
  event.preventDefault();
  nameInput.value?.focus();
};

const stopRenaming = () => {
  isRenaming.value = false;
  emit("enableDragging");
};

const saveName = () => {
  if (!isRenaming.value) return;
  if (/\S/.test(newName.value)) emit("setCardName", props.card.id, newName.value);
  stopRenaming();
};
</script>

<style scoped>
.kanban-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5em;
  width: 100%;
  border-radius: 10px;
  background-color: var(--card-background);
  line-height: 1.43;
  cursor: pointer;
}

.is-card {
  padding: 0.78em 0.86em;
  box-shadow: var(--shadow-card);
}

.is-card:hover,
.is-card:focus-within {
  box-shadow: 0 0 0 2px var(--accent);
}

/* Reaches the card's edges, over its padding. The card grows once the file is found; the fixed height
   keeps it from moving again when the picture loads. */
.card-cover {
  flex-shrink: 0;
  width: calc(100% + 1.72em);
  max-width: none;
  height: 8.6em;
  margin: -0.78em -0.86em 0.2em;
  border-radius: 10px 10px 0 0;
  object-fit: cover;
  object-position: top;
}

.is-card:focus-visible {
  outline: none;
}

.is-divider {
  padding: 0.5em 0.3em;
  cursor: grab;
}

.is-divider hr {
  border-color: var(--text-dim);
  opacity: 0.45;
}

textarea:focus-visible {
  outline: none;
}

.match-reason {
  display: -webkit-box;
  width: 100%;
  padding-left: 0.6em;
  overflow: hidden;
  overflow-wrap: anywhere;
  border-left: 2px solid var(--border);
  color: var(--card-details);
  font-size: 0.9em;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}

.filter-value:hover {
  box-shadow: 0 0 0 1.5px var(--card-details);
}

.card-name {
  width: 100%;
  overflow-wrap: anywhere;
  font-weight: 500;
  text-wrap: pretty;
}

.card-details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.15em 0.85em;
  color: var(--card-details);
  font-size: 0.9em;
  line-height: 1.75;
}

.card-number {
  font-variant-numeric: tabular-nums;
  font-weight: 500;
}

.card-detail {
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
}

.card-detail.is-overdue {
  padding: 0 0.55em;
  border-radius: 6px;
  background-color: #b42318;
  color: #fff;
  font-weight: 600;
}

.stroke-accent-ink {
  stroke: var(--accent-ink);
}

.card-actions {
  position: absolute;
  top: 5px;
  right: 5px;
  display: flex;
  gap: 2px;
  border-radius: 8px;
  background-color: var(--card-background);
  opacity: 0;
  pointer-events: none;
}

.kanban-card:hover .card-actions,
.kanban-card:focus-within .card-actions {
  opacity: 1;
  pointer-events: auto;
}

.card-actions button {
  display: grid;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  color: var(--card-details);
  place-items: center;
}

.card-actions button:hover {
  background-color: color-mix(in srgb, currentColor 14%, transparent);
}
</style>
