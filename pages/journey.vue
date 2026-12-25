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
  <div class="flex h-full flex-col">
    <header class="flex shrink-0 flex-wrap items-center gap-2.5 px-6 pb-3 pt-4">
      <div class="min-w-0 flex-1">
        <h1 class="text-[21px] font-semibold tracking-tight">{{ $t("pages.journey.heading") }}</h1>
        <p class="text-dim">{{ $t("pages.journey.summary", { finished: finished.length, ahead: ahead.length }) }}</p>
      </div>
      <input
        v-model="search"
        class="field h-9 w-56 px-3"
        type="search"
        :aria-label="$t('pages.journey.search')"
        :placeholder="$t('pages.journey.search')"
      >
      <div class="relative">
        <select v-model="boardId" class="field h-9 max-w-60 cursor-pointer appearance-none truncate pl-3 pr-9" :aria-label="$t('pages.journey.board')">
          <option value="">{{ $t("pages.journey.allBoards") }}</option>
          <option v-for="board in boards.boards" :key="board.id" :value="board.id">{{ board.title }}</option>
        </select>
        <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-[11px] size-3.5" />
      </div>
    </header>

    <div v-if="selected" class="journey">
      <JourneyRoute
        class="custom-scrollbar pane"
        :finished="finished"
        :ahead="ahead"
        :places="places"
        :selected="selected.card.number ?? null"
        @select="select"
      />
      <div ref="detail" class="custom-scrollbar pane">
        <JourneyDetail
          :key="selected.card.number"
          :item="selected"
          :is-first="place <= 1"
          :is-last="place === places.size"
          @move="move"
          @remove="remove"
        />
      </div>
    </div>
    <div v-else class="mx-auto flex max-w-md flex-1 flex-col justify-center gap-2 p-6 text-center">
      <p class="text-lg font-semibold">{{ $t(isFiltered ? "pages.journey.noResults" : "pages.journey.empty") }}</p>
      <p v-if="!isFiltered" class="text-dim-2">{{ $t("pages.journey.emptyText") }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { journeyOf, type JourneyCard } from "@/utils/journey";
import { PhCaretDown } from "@phosphor-icons/vue";

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const boards = useBoardsStore();
const { show: showMessage } = useToast();

const search = ref("");
const boardId = ref("");
const isFiltered = computed(() => search.value.trim() !== "" || boardId.value !== "");

const journey = computed(() => journeyOf(boards.boards));

const matches = ({ board, card }: JourneyCard) => {
  if (boardId.value && board.id !== boardId.value) return false;
  const text = [card.name, `#${card.number}`, ...(card.tags ?? []).map((tag) => tag.text)].join(" ").toLowerCase();
  return search.value.toLowerCase().split(/\s+/).every((word) => text.includes(word));
};
const finished = computed(() => journey.value.finished.filter(matches));
const ahead = computed(() => journey.value.ahead.filter(matches));
const places = computed(() => new Map(journey.value.ahead.map(({ card }, index) => [card.number!, index + 1])));

// The selected card is in the address, so coming back from its board returns to it
const selected = computed(() => {
  const all = [...ahead.value, ...finished.value];
  return all.find(({ card }) => String(card.number) === route.query.card) ?? ahead.value[0] ?? finished.value.at(-1) ?? null;
});
const place = computed(() => places.value.get(selected.value?.card.number ?? -1) ?? 0);

const detail = ref<HTMLElement | null>(null);
const select = (number: number) => {
  router.replace({ path: route.path, query: { card: number } });
  // In a narrow window the card is below the list
  if (window.matchMedia("(max-width: 1023px)").matches) nextTick(() => detail.value?.scrollIntoView());
  else detail.value?.scrollTo({ top: 0 });
};

const move = (by: -1 | 1) => {
  const order = [...places.value.keys()];
  const from = place.value - 1;
  const [number] = order.splice(from, 1);
  order.splice(from + by, 0, number!);
  boards.setJourneyOrder(order);
  select(number!);
};

const remove = () => {
  const { board, column, card } = selected.value!;
  const before = card.journey?.isOn;
  boards.changeJourney(board.id, column.id, card.id!, { isOn: false });
  showMessage(t("pages.journey.removed", { name: card.name }), {
    label: t("components.toast.undo"),
    run: () => {
      const found = boards.cardByNumber(card.number!);
      if (found) boards.changeJourney(found.board.id, found.column.id, card.id!, { isOn: before });
    },
  });
};
</script>

<style scoped>
.journey {
  display: grid;
  flex: 1;
  grid-template-columns: 340px minmax(0, 1fr);
  min-height: 0;
}

.pane {
  padding: 8px 24px 32px;
  overflow-y: auto;
}

@media (max-width: 1023px) {
  .journey {
    display: block;
  }

  .pane {
    overflow: visible;
  }
}
</style>
