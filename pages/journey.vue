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
        <p class="text-dim">
          {{ $t("pages.journey.description") }}
          <span role="status">{{ $t("pages.journey.summary", { finished: finished.length, ahead: ahead.length }) }}</span>
        </p>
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
      <div v-if="releaseFilters.length > 0" class="relative">
        <select v-model="releaseFilter" class="field h-9 max-w-60 cursor-pointer appearance-none truncate pl-3 pr-9" :aria-label="$t('pages.journey.release.filter')">
          <option value="">{{ $t("pages.journey.release.any") }}</option>
          <option v-for="option in releaseFilters" :key="option.value" :value="option.value">{{ option.label }}</option>
        </select>
        <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-[11px] size-3.5" />
      </div>
    </header>

    <div v-if="selected || isMissing" class="journey" :class="{ 'has-open-card': requested !== null }">
      <JourneyRoute
        ref="list"
        class="custom-scrollbar pane list"
        :finished="finished"
        :ahead="ahead"
        :places="places"
        :selected="selected?.card.number ?? null"
        @select="select"
        @place="place"
      />
      <div ref="detail" class="custom-scrollbar pane detail">
        <button ref="backButton" type="button" class="outline-button back mb-3 h-9 px-3" @click="back">
          <PhArrowLeft class="size-4" />{{ $t("pages.journey.back") }}
        </button>
        <div v-if="!selected" class="flex flex-col items-start gap-3">
          <p class="text-lg font-semibold">
            {{ missingCard ? $t("pages.journey.notOnIt", { name: missingCard.card.name }) : $t("pages.journey.noCard", { number: requested }) }}
          </p>
          <div v-if="missingCard" class="flex flex-wrap gap-2">
            <button type="button" class="primary-button h-[38px] px-4" @click="addMissing">{{ $t("pages.journey.addCard") }}</button>
            <NuxtLink
              :to="{ path: `/kanban/${missingCard.board.id}`, query: { card: missingCard.card.id } }"
              class="outline-button h-[38px] px-4"
            >
              {{ $t("pages.journey.openCard") }}
            </NuxtLink>
          </div>
        </div>
        <JourneyDetail
          v-else
          :key="selected.card.number"
          :item="selected"
          :is-first="shownPlace <= 0"
          :is-last="shownPlace === ahead.length - 1"
          @move="(by) => place(selected!.card.number!, shownPlace + by)"
          @moveToTop="place(selected!.card.number!, 0)"
          @change="keepOpen"
          @customise="setupBoardId = selected!.board.id"
          @remove="remove"
        />
      </div>
    </div>
    <div v-else class="mx-auto flex max-w-md flex-1 flex-col justify-center gap-2 p-6 text-center">
      <p class="text-lg font-semibold">{{ $t(isFiltered ? "pages.journey.noResults" : "pages.journey.empty") }}</p>
      <p v-if="!isFiltered" class="text-dim-2">{{ $t("pages.journey.emptyText") }}</p>
      <button v-else type="button" class="outline-button mx-auto h-9 px-4" @click="clear">{{ $t("pages.journey.clearFilters") }}</button>
    </div>

    <ModalJourneySetup
      v-if="setupBoard"
      :open="setupBoardId !== ''"
      :board="setupBoard"
      @closeModal="setupBoardId = ''"
      @save="(journey, columnSteps) => boards.setBoardJourney(setupBoardId, journey, columnSteps)"
    />
  </div>
</template>

<script setup lang="ts">
import { journeyOf, journeyOfBoard, matchesRelease, placeAmong, type JourneyCard } from "@/utils/journey";
import { isDivider } from "@/utils/cardValues";
import { PhArrowLeft, PhCaretDown } from "@phosphor-icons/vue";

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const boards = useBoardsStore();
const { show: showMessage } = useToast();

const { search, boardId, releaseFilter, lastCard, clear } = useJourneyFilters();
if (boardId.value && !boards.boardById(boardId.value)) boardId.value = "";
const isFiltered = computed(() => search.value.trim() !== "" || boardId.value !== "");

const setupBoardId = ref("");
const setupBoard = computed(() => boards.boardById(setupBoardId.value));

// Each board has its own environments, so the filter is for one board
const { environmentName } = useJourneyNames();
const releaseFilters = computed(() => {
  const board = boards.boardById(boardId.value);
  const environments = board ? journeyOfBoard(board).environments : [];
  if (environments.length === 0) return [];
  const names = environments.map(environmentName);
  return [
    { value: "none", label: t("pages.journey.release.nowhere") },
    ...environments.map(({ id }, i) => ({
      value: `furthest:${id}`,
      label: names[i + 1]
        ? t("pages.journey.release.onNotNext", { environment: names[i]!, next: names[i + 1]! })
        : t("pages.journey.release.on", { environment: names[i]! }),
    })),
    ...environments.slice(1).map(({ id }, i) => ({ value: `missing:${id}`, label: t("pages.journey.release.notOn", { environment: names[i + 1]! }) })),
  ];
});
watch(releaseFilters, (filters) => {
  if (!filters.some(({ value }) => value === releaseFilter.value)) releaseFilter.value = "";
});

const journey = computed(() => journeyOf(boards.boards));

const matches = ({ board, card, view }: JourneyCard) => {
  if (boardId.value && board.id !== boardId.value) return false;
  if (releaseFilter.value && !matchesRelease(view, releaseFilter.value)) return false;
  const text = [card.name, `#${card.number}`, ...(card.tags ?? []).map((tag) => tag.text)].join(" ").toLowerCase();
  return search.value.toLowerCase().split(/\s+/).every((word) => text.includes(word));
};
const finished = computed(() => journey.value.finished.filter(matches));
const ahead = computed(() => journey.value.ahead.filter(matches));
const places = computed(() => new Map(journey.value.ahead.map(({ card }, index) => [card.number!, index + 1])));

// The open card is in the address, so links to it and coming back from its board both work
const requested = computed(() => Number(route.query.card) || null);
const requestedItem = computed(() =>
  [...journey.value.ahead, ...journey.value.finished].find(({ card }) => card.number === requested.value),
);
// Say so when the card in the address can't be shown, rather than showing another one
const isMissing = computed(() => boards.initialized && requested.value !== null && !requestedItem.value);
const missingCard = computed(() => {
  const found = isMissing.value ? boards.cardByNumber(requested.value!) : null;
  return found && !isDivider(found.card) ? found : null;
});

const selected = computed(() => {
  if (requestedItem.value) return requestedItem.value;
  if (isMissing.value) return null;
  const all = [...ahead.value, ...finished.value];
  return all.find(({ card }) => card.number === lastCard.value) ?? ahead.value[0] ?? finished.value.at(-1) ?? null;
});
const shownPlace = computed(() => ahead.value.findIndex(({ card }) => card.number === selected.value?.card.number));

const open = (number: number | null) => router.replace({ path: route.path, query: number === null ? {} : { card: number } });

// A link to a card shows it, whatever was filtered before
watch(
  [requested, () => boards.initialized],
  () => {
    if (requested.value !== null) lastCard.value = requested.value;
    if (requestedItem.value && !matches(requestedItem.value)) clear();
  },
  { immediate: true },
);
// A new filter moves on to a card that it shows
watch([search, boardId, releaseFilter], () => {
  if (requestedItem.value && !matches(requestedItem.value)) open(null);
});

const list = ref<{ reveal: () => void; focusSelected: () => void } | null>(null);
const detail = ref<HTMLElement | null>(null);
const backButton = ref<HTMLElement | null>(null);

const select = async (number: number) => {
  await open(number);
  await nextTick();
  detail.value?.scrollTo({ top: 0 });
  // In a narrow window the card takes the place of the list
  if (backButton.value?.offsetParent) backButton.value.focus();
};
const back = async () => {
  await open(null);
  await nextTick();
  list.value?.focusSelected();
};
/** Keeps the card open when a change moves it in the list or out of the filter. */
const keepOpen = () => {
  if (requested.value === null) open(selected.value!.card.number!);
};

/** Puts a card at a place among the cards ahead that are shown. */
const place = (number: number, index: number) => {
  const shown = ahead.value.map(({ card }) => card.number!);
  if (index === shown.indexOf(number) || shown[index] === undefined) return;
  boards.setJourneyOrder(placeAmong([...places.value.keys()], shown, number, index));
  open(number);
};

const addMissing = () => {
  const { board, column, card } = missingCard.value!;
  boards.changeJourney(board.id, column.id, card.id!, { isOn: true });
};

const remove = async () => {
  const { board, column, card } = selected.value!;
  const shown = [...finished.value, ...ahead.value].map((item) => item.card.number!);
  const index = shown.indexOf(card.number!);
  const before = card.journey;
  // On to the next card in the list
  await open(shown[index + 1] ?? shown[index - 1] ?? null);
  boards.changeJourney(board.id, column.id, card.id!, { isOn: false });
  showMessage(t("pages.journey.removed", { name: card.name }), {
    label: t("components.toast.undo"),
    run: () => {
      boards.restoreJourney(card.number!, before);
      open(card.number!);
    },
  });
  await nextTick();
  if (document.activeElement === document.body) list.value?.focusSelected();
};
</script>

<style scoped>
.journey {
  display: grid;
  flex: 1;
  grid-template-columns: 340px minmax(0, 1fr);
  min-height: 0;
}

.back {
  display: none;
  align-items: center;
  gap: 6px;
}

.pane {
  min-height: 0;
  padding: 8px 24px 32px;
  overflow-y: auto;
}

@media (max-width: 1023px) {
  .journey {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
  }

  /* The list or the open card */
  .has-open-card .list,
  .journey:not(.has-open-card) .detail {
    display: none;
  }

  .back {
    display: inline-flex;
  }
}
</style>
