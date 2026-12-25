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
  <div>
    <button v-if="hidden > 0" type="button" class="outline-button mb-2 h-9 px-3" @click="shown += 30">
      {{ $t("pages.journey.showEarlier", { n: hidden }) }}
    </button>
    <ol class="route">
      <template v-for="(item, index) in recent" :key="item.card.number">
        <li v-if="index === 0 || dayOf(item) !== dayOf(recent[index - 1]!)" class="heading is-finished">
          {{ dayOf(item) }}
        </li>
        <li class="is-finished" :class="{ 'is-selected': item.card.number === selected }">
          <span class="dot is-small"><PhCheck weight="bold" class="size-3.5" /></span>
          <button type="button" :aria-current="item.card.number === selected || undefined" @click="$emit('select', item.card.number!)">
            <span class="name">{{ item.card.name }}</span>
            <span class="text-dim text-[13px]">{{ $t(isLive(item) ? "pages.journey.finished" : "pages.journey.finishedNotProd") }}</span>
          </button>
        </li>
      </template>
      <li v-if="ahead.length > 0" class="heading">{{ $t("pages.journey.ahead") }}</li>
      <li v-for="item in ahead" :key="item.card.number" :class="{ 'is-selected': item.card.number === selected }">
        <span class="dot">{{ places.get(item.card.number!) }}</span>
        <button type="button" :aria-current="item.card.number === selected || undefined" @click="$emit('select', item.card.number!)">
          <span class="name">{{ item.card.name }}</span>
          <span class="bar" aria-hidden="true">
            <i v-for="step in item.view.steps" :key="step.step" :class="[`is-${step.state}`, { 'is-current': step.isCurrent }]" />
          </span>
          <span class="text-dim text-[13px]">
            {{
              $t("pages.journey.progress", {
                step: $t(`pages.journey.steps.${item.view.current}.name`),
                passed: item.view.passed,
                total: item.view.steps.length,
              })
            }}
          </span>
        </button>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { formatPastDay } from "@/utils/dueDate";
import type { JourneyCard } from "@/utils/journey";
import { PhCheck } from "@phosphor-icons/vue";

const props = defineProps<{
  finished: JourneyCard[];
  ahead: JourneyCard[];
  /** Each card's place among all the cards ahead, which a filter does not change. */
  places: Map<number, number>;
  selected: number | null;
}>();
defineEmits<{ select: [number: number] }>();

const { t, locale } = useI18n();

// The latest finished cards sit next to the ones ahead, so older ones are added above
const shown = ref(5);
const recent = computed(() => props.finished.slice(-shown.value));
const hidden = computed(() => props.finished.length - recent.value.length);

const dayOf = ({ card }: JourneyCard) =>
  card.journey?.finishedAt ? formatPastDay(card.journey.finishedAt, locale.value) : t("pages.journey.earlier");

const isLive = ({ view }: JourneyCard) => view.steps.every(({ step, state }) => step !== "prod" || state !== "todo");
</script>

<style scoped>
li {
  position: relative;
  padding-left: 42px;
}

/* The line to the next card */
li:not(:last-child)::before {
  position: absolute;
  top: 26px;
  bottom: -12px;
  left: 14px;
  width: 3px;
  background-color: var(--border);
  content: "";
}

li.is-finished:not(:last-child)::before {
  background-color: var(--accent);
}

.heading {
  padding: 8px 0 4px 54px;
  color: var(--text-dim);
  font-size: 13px;
  font-weight: 600;
}

.heading::first-letter {
  text-transform: uppercase;
}

li.heading:not(:last-child)::before {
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
}

.name {
  display: block;
  font-weight: 550;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.bar {
  display: flex;
  gap: 2px;
  margin: 6px 0 3px;
}

.bar i {
  flex: 1;
  height: 5px;
  border-radius: 1px;
  background-color: var(--border);
}

.bar .is-done {
  background-color: var(--accent);
}

.bar .is-current {
  background-color: var(--accent-ink);
}

.bar .is-skipped {
  height: 1px;
  align-self: center;
}
</style>
