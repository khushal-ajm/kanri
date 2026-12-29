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
  <div ref="pane" class="route">
    <button v-if="hidden > 0" type="button" class="outline-button mb-2 h-9 px-3" @click="showEarlier">
      {{ $t("pages.journey.showEarlier", { n: hidden }) }}
    </button>
    <ol :aria-label="$t('pages.journey.finished')">
      <li v-for="(item, index) in recent" :key="item.card.number">
        <h2 v-if="index === 0 || dayOf(item) !== dayOf(recent[index - 1]!)" class="heading is-finished">{{ dayOf(item) }}</h2>
        <div
          class="row is-finished"
          :class="{ 'is-selected': item.card.number === selected, 'is-end': ahead.length === 0 && index === recent.length - 1 }"
        >
          <span class="dot is-small"><PhCheck weight="bold" class="size-3.5" /></span>
          <button type="button" :aria-current="item.card.number === selected || undefined" @click="$emit('select', item.card.number!)">
            <span class="name">{{ item.card.name }}</span>
            <span class="text-dim text-[13px]">{{ finishedText(item) }}<template v-if="item.card.journey?.finishedAt"> · {{ formatDateTime(item.card.journey.finishedAt, locale) }}</template></span>
          </button>
        </div>
      </li>
    </ol>
    <template v-if="ahead.length > 0">
      <h2 ref="aheadHeading" class="heading" :class="{ 'is-start': finished.length === 0 }">{{ $t("pages.journey.ahead") }}</h2>
      <Container
        tag="ol"
        class="ahead"
        orientation="vertical"
        lock-axis="y"
        drag-class="cursor-grabbing"
        :aria-label="$t('pages.journey.ahead')"
        @drop="drop"
      >
        <Draggable v-for="(item, index) in ahead" :key="item.card.number" tag="li">
          <div class="row" :class="{ 'is-selected': item.card.number === selected, 'is-end': index === ahead.length - 1 }">
            <span class="dot">{{ places.get(item.card.number!) }}</span>
            <button
              type="button"
              :aria-current="item.card.number === selected || undefined"
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
              :title="ahead.length > 1 ? $t('pages.journey.dragHint') : undefined"
              @click="$emit('select', item.card.number!)"
              @keydown.alt.up.prevent="(event: KeyboardEvent) => moveWithKeys(event, item, index - 1)"
              @keydown.alt.down.prevent="(event: KeyboardEvent) => moveWithKeys(event, item, index + 1)"
            >
              <span class="name">{{ item.card.name }}</span>
              <span class="bar" aria-hidden="true">
                <i v-for="step in item.view.steps" :key="step.step" :class="[`is-${step.state}`, { 'is-current': step.isCurrent }]" />
              </span>
              <span class="text-dim text-[13px]">{{ progressText(item.view) }}</span>
            </button>
          </div>
        </Draggable>
      </Container>
    </template>
  </div>
</template>

<script setup lang="ts">
import { formatDateTime, formatPastDay } from "@/utils/dueDate";
import type { JourneyCard } from "@/utils/journey";
import { RELEASE_STEP } from "@/utils/journeyValues";
import { PhCheck } from "@phosphor-icons/vue";
//@ts-expect-error this library doesn't have types
import { Container, Draggable } from "vue3-smooth-dnd";

const props = defineProps<{
  finished: JourneyCard[];
  ahead: JourneyCard[];
  /** Each card's place among all the cards ahead, which a filter does not change. */
  places: Map<number, number>;
  selected: number | null;
}>();
const emit = defineEmits<{ select: [number: number]; place: [number: number, place: number] }>();

const { t, locale } = useI18n();
const { environmentName, progressText } = useJourneyNames();

// The latest finished cards sit next to the ones ahead, so older ones are added above
const shown = ref(5);
const recent = computed(() => props.finished.slice(-shown.value));
const hidden = computed(() => props.finished.length - recent.value.length);

const dayOf = ({ card }: JourneyCard) =>
  card.journey?.finishedAt ? formatPastDay(card.journey.finishedAt, locale.value) : t("pages.journey.earlier");

const finishedText = ({ view: { release, steps } }: JourneyCard) => {
  const isReleased = steps.every(({ step, state }) => step !== RELEASE_STEP || state !== "todo");
  if (!release || isReleased) return t("pages.journey.finished");
  if (!release.furthest) return t("pages.journey.finishedNotReleased");
  const final = release.environments.findLast(({ state }) => state === "todo")!;
  return t("pages.journey.finishedNotOn", { environment: environmentName(final) });
};

/* What is in view */

const pane = ref<HTMLElement | null>(null);
const aheadHeading = ref<HTMLElement | null>(null);
const selectedButton = () => pane.value?.querySelector<HTMLElement>(".is-selected button");

/** Shows the selected card, adding older finished cards when it is one of them. */
const reveal = async (block: ScrollLogicalPosition = "nearest") => {
  const index = props.finished.findIndex(({ card }) => card.number === props.selected);
  if (index !== -1) shown.value = Math.max(shown.value, props.finished.length - index);
  await nextTick();
  selectedButton()?.scrollIntoView({ block });
};
const focusSelected = async () => {
  await reveal();
  selectedButton()?.focus({ preventScroll: true });
};
defineExpose({ reveal, focusSelected });

onMounted(async () => {
  if (props.selected !== props.ahead[0]?.card.number) return reveal("center");
  await nextTick();
  // Open at the work ahead, with the last finished card still above it
  if (pane.value && aheadHeading.value) pane.value.scrollTop = aheadHeading.value.offsetTop - 90;
});
watch(
  () => [props.selected, props.selected && props.places.get(props.selected)],
  () => reveal(),
  { flush: "post" },
);

const showEarlier = async () => {
  const list = pane.value!;
  const below = list.scrollHeight - list.scrollTop;
  shown.value += 30;
  await nextTick();
  // The cards that were in view stay where they were
  list.scrollTop = list.scrollHeight - below;
  if (hidden.value === 0) list.querySelector<HTMLElement>(".row button")?.focus({ preventScroll: true });
};

/* Order */

const drop = ({ removedIndex, addedIndex }: { removedIndex: number | null; addedIndex: number | null }) => {
  if (removedIndex === null || addedIndex === null || removedIndex === addedIndex) return;
  emit("place", props.ahead[removedIndex]!.card.number!, addedIndex);
};

const moveWithKeys = async (event: KeyboardEvent, { card }: JourneyCard, place: number) => {
  if (place < 0 || place >= props.ahead.length) return;
  const button = event.currentTarget as HTMLElement;
  emit("place", card.number!, place);
  await nextTick();
  // Moving the row in the page takes the focus away from it
  button.focus({ preventScroll: true });
};
</script>

<style scoped>
.route {
  position: relative;
  /* showEarlier keeps the place itself */
  overflow-anchor: none;
}

.row {
  position: relative;
  padding-left: 42px;
}

.ahead.smooth-dnd-container.vertical {
  min-height: 0 !important;
  /* Letting go just under the last card still drops it there */
  padding-bottom: 48px;
}

/* The drag library cuts off whatever sticks out, which is the line to the next card */
.ahead.smooth-dnd-container.vertical > :deep(.smooth-dnd-draggable-wrapper) {
  overflow: visible;
}

/* The line to the next card */
.row:not(.is-end)::before,
.heading:not(.is-start)::before {
  position: absolute;
  top: 26px;
  bottom: -12px;
  left: 14px;
  width: 3px;
  background-color: var(--border);
  content: "";
}

.row.is-finished::before,
.heading.is-finished::before {
  background-color: var(--accent);
}

.heading {
  position: relative;
  padding: 8px 0 4px 54px;
  color: var(--text-dim);
  font-size: 13px;
  font-weight: 600;
}

.heading::first-letter {
  text-transform: uppercase;
}

.heading:not(.is-start)::before {
  top: 0;
  bottom: 0;
}

.dot {
  position: absolute;
  top: 9px;
  left: 0;
  display: grid;
  width: 31px;
  height: 31px;
  border: 2px solid var(--text-dim);
  border-radius: 50%;
  background-color: var(--bg-primary);
  font-size: 13px;
  font-weight: 600;
  place-items: center;
}

.dot.is-small {
  top: 10px;
  left: 4px;
  width: 23px;
  height: 23px;
  border-color: var(--accent);
  background-color: var(--accent);
  color: var(--on-accent);
}

.is-selected .dot:not(.is-small) {
  border: 3px solid var(--accent);
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}

button:not(.outline-button) {
  display: block;
  width: 100%;
  margin-bottom: 4px;
  padding: 8px 12px;
  border-radius: 9px;
  text-align: left;
}

button:not(.outline-button):hover {
  background-color: var(--surface-hover);
}

.is-selected button {
  background-color: var(--surface-column);
  box-shadow: inset 3px 0 0 var(--accent-ink);
}

.name {
  display: block;
  font-weight: 550;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.bar {
  display: flex;
  align-items: center;
  height: 9px;
  gap: 2px;
  margin: 6px 0 3px;
}

.bar i {
  flex: 1;
  height: 5px;
  border-radius: 1px;
  background-color: color-mix(in srgb, var(--text-dim) 60%, var(--bg-primary));
}

.bar .is-done {
  background-color: var(--accent);
}

/* Taller too, because the two colours are close in some themes */
.bar .is-current {
  height: 9px;
  background-color: var(--accent-ink);
}

.bar .is-skipped {
  height: 1px;
  align-self: center;
}
</style>
