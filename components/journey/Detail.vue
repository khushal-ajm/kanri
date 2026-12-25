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
  <article>
    <h2 class="text-[23px] font-semibold leading-tight tracking-tight [overflow-wrap:anywhere]">{{ card.name }}</h2>
    <div class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px]">
      <span class="text-dim">#{{ card.number }}</span>
      <span class="text-dim">{{ item.board.title }}, {{ item.column.title }}</span>
      <span v-if="priority" class="flex items-center gap-1 font-semibold">
        <component :is="priority.icon" weight="bold" class="size-3.5" :style="{ color: iconColor(priority.color) }" />
        {{ $t(`modals.editCard.priorities.${priority.value}`) }}
      </span>
      <KanbanTagDisplay v-for="tag in card.tags ?? []" :key="tag.id ?? tag.text" :tag="tag" />
    </div>
    <p v-if="item.view.isFinished && card.journey?.finishedAt" class="mt-2">
      {{ $t("pages.journey.finishedOn", { date: formatPastDay(card.journey.finishedAt, locale) }) }}
    </p>

    <JourneyStepper class="my-5" :steps="item.view.steps" :selected="step" @select="(value) => (chosen = value)" />

    <section class="step-panel" :aria-label="$t(`pages.journey.steps.${step}.name`)">
      <h3 class="text-[17px] font-semibold">
        {{ $t(`pages.journey.steps.${step}.name`) }}<template v-if="stateText">: {{ stateText }}</template>
      </h3>
      <p class="text-mid">{{ $t(`pages.journey.steps.${step}.text`) }}</p>

      <ul v-if="stepPoints.length > 0" class="mt-2">
        <li v-for="point in stepPoints" :key="point.id" class="entry">
          <label>
            <input type="checkbox" class="checkbox" :checked="point.finished" @change="togglePoint(point.id)">
            <span :class="{ 'is-finished': point.finished }">{{ point.text }}</span>
          </label>
          <button
            type="button"
            class="icon-button size-7"
            :aria-label="$t('pages.journey.removePoint', { text: point.text })"
            @click="change({ points: points.filter(({ id }) => id !== point.id) })"
          >
            <PhX class="size-4" />
          </button>
        </li>
      </ul>

      <form class="mt-3 flex gap-2" @submit.prevent="addPoint">
        <input
          v-model="newPoint"
          class="field h-[38px] min-w-0 flex-1 px-3"
          maxlength="1000"
          type="text"
          :aria-label="$t(pointLabel)"
          :placeholder="$t(pointLabel)"
          :spellcheck="!settings.disableSpellcheck"
        >
        <button type="submit" class="outline-button h-[38px] px-4">{{ $t("pages.journey.add") }}</button>
      </form>
      <p v-if="openElsewhere > 0" class="text-dim mt-2 text-[13px]">
        {{ $t("pages.journey.openElsewhere", { n: openElsewhere }, openElsewhere) }}
      </p>

      <div class="mt-3 flex flex-wrap gap-2">
        <template v-if="state === 'todo'">
          <button type="button" class="primary-button h-[38px] px-4" @click="setStep('done')">{{ $t("pages.journey.markDone") }}</button>
          <button type="button" class="outline-button h-[38px] px-4" @click="setStep('skipped')">{{ $t("pages.journey.notNeeded") }}</button>
        </template>
        <button v-else type="button" class="outline-button h-[38px] px-4" @click="setStep('todo')">{{ $t("pages.journey.reopen") }}</button>
      </div>
    </section>

    <section v-if="(card.tasks ?? []).length > 0" class="mt-6">
      <h3 class="text-[17px] font-semibold">{{ $t("pages.journey.left") }}</h3>
      <ul class="mt-1">
        <li v-for="(task, index) in card.tasks" :key="task.id ?? index" class="entry">
          <label>
            <input type="checkbox" class="checkbox" :checked="task.finished" @change="toggleTask(index)">
            <span :class="{ 'is-finished': task.finished }">{{ task.name }}</span>
          </label>
        </li>
      </ul>
    </section>

    <div class="mt-6 flex flex-wrap gap-2">
      <NuxtLink :to="{ path: `/kanban/${item.board.id}`, query: { card: card.id } }" class="outline-button h-[38px] px-4">
        {{ $t("pages.journey.openCard") }}
      </NuxtLink>
      <template v-if="!item.view.isFinished">
        <button type="button" class="outline-button h-[38px] px-4" :disabled="isFirst" @click="$emit('move', -1)">
          {{ $t("pages.journey.moveEarlier") }}
        </button>
        <button type="button" class="outline-button h-[38px] px-4" :disabled="isLast" @click="$emit('move', 1)">
          {{ $t("pages.journey.moveLater") }}
        </button>
      </template>
      <button type="button" class="outline-button h-[38px] px-4" @click="$emit('remove')">{{ $t("pages.journey.remove") }}</button>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { CardJourney, JourneyStep, JourneyStepState } from "@/types/kanban-types";
import { CARD_PRIORITIES } from "@/utils/cardFields";
import { ensureReadable } from "@/utils/contrast";
import { formatPastDay } from "@/utils/dueDate";
import { generateUniqueID } from "@/utils/idGenerator";
import type { JourneyCard } from "@/utils/journey";
import { PhX } from "@phosphor-icons/vue";

const props = defineProps<{ item: JourneyCard; isFirst: boolean; isLast: boolean }>();
defineEmits<{ move: [by: -1 | 1]; remove: [] }>();

const { t, locale } = useI18n();
const settings = useSettingsStore();
const boards = useBoardsStore();
const tokens = useThemeTokens();

const card = computed(() => props.item.card);
const priority = computed(() => CARD_PRIORITIES.find(({ value }) => value === card.value.priority));
const iconColor = (color: string) => ensureReadable(color, tokens.value.text, [tokens.value.background], 3);

// The step the user clicked, or otherwise the one to work on now
const chosen = ref<JourneyStep | null>(null);
const step = computed<JourneyStep>(() => {
  const { steps, current } = props.item.view;
  if (chosen.value && steps.some((view) => view.step === chosen.value)) return chosen.value;
  return current ?? steps.at(-1)!.step;
});
const state = computed(() => props.item.view.steps.find((view) => view.step === step.value)!.state);
const stateText = computed(() => {
  if (step.value === props.item.view.current) return t("pages.journey.here");
  if (state.value === "todo") return "";
  return t(state.value === "done" ? "pages.journey.stateDone" : "pages.journey.stateSkipped");
});

const change = (changes: Partial<CardJourney>) =>
  boards.changeJourney(props.item.board.id, props.item.column.id, card.value.id!, changes);

const setStep = (value: JourneyStepState) => {
  const changed = step.value;
  change({ steps: { ...card.value.journey?.steps, [changed]: value } });
  // Finishing a step goes on to the next one; reopening one stays on it
  chosen.value = value === "todo" ? changed : null;
};

const points = computed(() => card.value.journey?.points ?? []);
const stepPoints = computed(() => points.value.filter((point) => point.step === step.value));
const openElsewhere = computed(() => points.value.filter((point) => point.step !== step.value && !point.finished).length);
const pointLabel = computed(() => (step.value === "polish" ? "pages.journey.addFeedback" : "pages.journey.addPoint"));

const newPoint = ref("");
const addPoint = () => {
  const text = newPoint.value.trim();
  if (!text) return;
  chosen.value = step.value;
  change({ points: [...points.value, { id: generateUniqueID(), step: step.value, text, finished: false }] });
  newPoint.value = "";
};
const togglePoint = (id: string) =>
  change({ points: points.value.map((point) => (point.id === id ? { ...point, finished: !point.finished } : point)) });

const toggleTask = (index: number) =>
  boards.mutateCard(props.item.board.id, props.item.column.id, card.value.id!, ({ tasks }) => {
    const task = tasks?.[index];
    if (task) task.finished = !task.finished;
  });
</script>

<style scoped>
.text-mid {
  color: var(--text-mid);
}

.step-panel {
  padding: 16px 18px;
  border-radius: 14px;
  background-color: var(--surface-column);
}

.entry {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid var(--border);
}

.entry label {
  display: flex;
  flex: 1;
  gap: 11px;
  min-width: 0;
  line-height: 20px;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.entry .checkbox {
  margin-top: 1px;
}

.entry .is-finished {
  color: var(--text-dim);
  text-decoration: line-through;
}
</style>
