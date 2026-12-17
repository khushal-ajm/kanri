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

<!-- A card's links: the cards it is blocked by, its parent card and its child cards.
     Linked cards can be on any board, so this reads the boards store, as MoveTo does. -->
<template>
  <div class="detail">
    <h3>{{ $t("modals.editCard.blockedBy") }}</h3>
    <ul v-if="blockedBy.length > 0" class="card-links" :aria-label="$t('modals.editCard.blockedBy')">
      <li v-for="link in blockedBy" :key="link.number" class="card-link">
        <CardEditorLinkedCard :link="link" @open="openCard" />
        <button
          type="button"
          class="icon-button size-7 shrink-0"
          :aria-label="$t('modals.editCard.linkRemove', { number: link.number })"
          @click="change({ blockedBy: blockedByNumbers.filter((n) => n !== link.number) })"
        >
          <PhX class="size-4" />
        </button>
      </li>
    </ul>
    <input
      v-model="newBlocker"
      class="field px-2 py-1"
      type="text"
      inputmode="numeric"
      :aria-label="$t('modals.editCard.blockedByAdd')"
      :placeholder="$t('modals.editCard.linkPlaceholder')"
      @keydown.enter="!$event.isComposing && addBlocker()"
    >
  </div>

  <div class="detail">
    <h3>{{ $t("modals.editCard.parent") }}</h3>
    <ul v-if="parent" class="card-links" :aria-label="$t('modals.editCard.parent')">
      <li class="card-link">
        <CardEditorLinkedCard :link="parent" @open="openCard" />
        <button
          type="button"
          class="icon-button size-7 shrink-0"
          :aria-label="$t('modals.editCard.linkRemove', { number: parent.number })"
          @click="change({ parent: null })"
        >
          <PhX class="size-4" />
        </button>
      </li>
    </ul>
    <input
      v-else
      v-model="newParent"
      class="field px-2 py-1"
      type="text"
      inputmode="numeric"
      :aria-label="$t('modals.editCard.parentSet')"
      :placeholder="$t('modals.editCard.linkPlaceholder')"
      @keydown.enter="!$event.isComposing && setParent()"
    >
  </div>

  <p v-if="problem" role="alert" class="link-problem">{{ problem }}</p>

  <div v-if="children.length > 0" class="detail">
    <h3>{{ $t("modals.editCard.children") }}</h3>
    <ul class="card-links" :aria-label="$t('modals.editCard.children')">
      <li v-for="link in children" :key="link.number" class="card-link">
        <CardEditorLinkedCard :link="link" @open="openCard" />
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { Card } from "@/types/kanban-types";
import { linkProblem, type CardLinks } from "@/utils/cardLinks";
import { PhX } from "@phosphor-icons/vue";
import type { LinkedCard } from "./LinkedCard.vue";

const props = defineProps<{ card: Card }>();
const emit = defineEmits<{ update: [links: CardLinks] }>();

const { t } = useI18n();
const router = useRouter();
const boardsStore = useBoardsStore();

const newBlocker = ref("");
const newParent = ref("");
const problem = ref("");
// Another card opened in the editor starts without the last card's message or input
watch(() => props.card.id, () => {
  problem.value = "";
  newBlocker.value = "";
  newParent.value = "";
});

const linked = (number: number, currentBoardId?: string): LinkedCard => {
  const found = boardsStore.cardByNumber(number);
  if (!found) return { number, deleted: true };
  const { board, column, card } = found;
  return {
    number,
    name: card.name,
    cardId: card.id!,
    boardId: board.id,
    place: board.id === currentBoardId ? column.title : `${board.title} · ${column.title}`,
  };
};

const currentBoardId = computed(() =>
  props.card.number === undefined ? undefined : boardsStore.cardByNumber(props.card.number)?.board.id,
);
const blockedByNumbers = computed(() => props.card.blockedBy ?? []);
const blockedBy = computed(() => blockedByNumbers.value.map((n) => linked(n, currentBoardId.value)));
const parent = computed(() => (props.card.parent === undefined ? null : linked(props.card.parent, currentBoardId.value)));
const children = computed(() =>
  props.card.number === undefined
    ? []
    : boardsStore.childrenOf(props.card.number).map(({ card }) => linked(card.number!, currentBoardId.value)),
);

/** A card number as typed: 12 or #12. */
const parseNumber = (text: string) => {
  const match = /^#?\s*(\d+)$/.exec(text.trim());
  return match ? Number(match[1]) : null;
};

/** Checks the change against the link rules, and saves it only if it keeps them. */
const change = (links: CardLinks) => {
  const reason = linkProblem(boardsStore.boards, props.card, links);
  problem.value = reason ? t(`modals.editCard.linkProblem.${reason.code}`, { ...reason }) : "";
  if (reason) return false;
  emit("update", links);
  return true;
};

const addBlocker = () => {
  const number = parseNumber(newBlocker.value);
  if (number === null) return (problem.value = t("modals.editCard.linkInvalid"));
  if (blockedByNumbers.value.includes(number)) return (newBlocker.value = "");
  if (change({ blockedBy: [...blockedByNumbers.value, number] })) newBlocker.value = "";
};

const setParent = () => {
  const number = parseNumber(newParent.value);
  if (number === null) return (problem.value = t("modals.editCard.linkInvalid"));
  if (change({ parent: number })) newParent.value = "";
};

const openCard = (link: Extract<LinkedCard, { deleted?: false }>) =>
  router.push({ path: `/kanban/${link.boardId}`, query: { card: link.cardId } });
</script>

<style scoped>
.card-links {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-link {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.link-problem {
  margin-top: -12px;
  color: var(--danger);
  font-size: 13px;
}
</style>
