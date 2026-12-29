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
    <JourneyFinishedDate
      v-if="item.view.isFinished"
      class="mt-2"
      :finished-at="card.journey?.finishedAt"
      @update="(finishedAt) => change({ finishedAt })"
    />

    <JourneyStepper class="my-5" :steps="item.view.steps" :selected="step" @select="(value) => (chosen = value)" />

    <section class="step-panel" :aria-label="stepName(step, stepView.name)">
      <h3 ref="stepHeading" tabindex="-1" class="text-[17px] font-semibold">
        {{ stepName(step, stepView.name) }}<template v-if="stateText">: {{ stateText }}</template>
      </h3>
      <p v-if="stepText(step, stepView.name)" class="text-mid">{{ stepText(step, stepView.name) }}</p>
      <p v-if="reasonText" class="text-dim mt-1 text-[13px]">{{ reasonText }}</p>

      <JourneyEnvironments
        v-if="isRelease && item.view.release"
        class="mt-3"
        :release="item.view.release"
        @change="changeDeployment"
      />

      <ul v-if="stepPoints.length > 0" ref="pointList" class="mt-2">
        <JourneyPoint
          v-for="point in stepPoints"
          :key="point.id"
          :point="point"
          @toggle="changePoint(point.id, { finished: !point.finished })"
          @rename="(text) => changePoint(point.id, { text })"
          @remove="removePoint(point.id)"
        />
      </ul>

      <form class="mt-3 flex gap-2" @submit.prevent="addPoint">
        <input
          ref="pointField"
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
          <button v-if="!isRelease" type="button" class="primary-button h-[38px] px-4" @click="(event) => setStep('done', event)">{{ $t("pages.journey.markDone") }}</button>
          <button v-if="!item.view.release?.furthest || !isRelease" type="button" class="outline-button h-[38px] px-4" @click="(event) => setStep('skipped', event)">
            {{ $t(isRelease ? "pages.journey.release.noneNeeded" : "pages.journey.notNeeded") }}
          </button>
        </template>
        <button v-else-if="!isRelease" type="button" class="outline-button h-[38px] px-4" @click="(event) => setStep('todo', event)">{{ $t("pages.journey.reopen") }}</button>
        <button v-if="isSetByUser" type="button" class="outline-button h-[38px] px-4" :title="$t('pages.journey.automaticHint')" @click="resetStep">
          {{ $t("pages.journey.automatic") }}
        </button>
      </div>
    </section>

    <section v-if="(card.tasks ?? []).length > 0" class="mt-6">
      <h3 class="text-[17px] font-semibold">
        {{ $t("pages.journey.subtasks", { finished: card.tasks!.filter(({ finished }) => finished).length, total: card.tasks!.length }) }}
      </h3>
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
        <button type="button" class="outline-button h-[38px] px-4" :aria-disabled="isFirst" @click="$emit('moveToTop')">
          {{ $t("pages.journey.moveToTop") }}
        </button>
        <button type="button" class="outline-button h-[38px] px-4" :aria-disabled="isFirst" @click="$emit('move', -1)">
          {{ $t("pages.journey.moveEarlier") }}
        </button>
        <button type="button" class="outline-button h-[38px] px-4" :aria-disabled="isLast" @click="$emit('move', 1)">
          {{ $t("pages.journey.moveLater") }}
        </button>
      </template>
      <button type="button" class="outline-button h-[38px] px-4" @click="$emit('customise')">{{ $t("pages.journey.customise") }}</button>
      <button type="button" class="outline-button h-[38px] px-4" @click="$emit('remove')">{{ $t("pages.journey.remove") }}</button>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { CardJourney, JourneyPoint, JourneyStepState } from "@/types/kanban-types";
import { CARD_PRIORITIES } from "@/utils/cardFields";
import { ensureReadable } from "@/utils/contrast";
import { generateUniqueID } from "@/utils/idGenerator";
import { pointStep, type DeploymentChange, type JourneyCard } from "@/utils/journey";
import { RELEASE_STEP } from "@/utils/journeyValues";

const props = defineProps<{ item: JourneyCard; isFirst: boolean; isLast: boolean }>();
const emit = defineEmits<{
  move: [by: -1 | 1];
  moveToTop: [];
  customise: [];
  remove: [];
  /** The card was changed here, so it should stay open. */
  change: [];
}>();

const { t } = useI18n();
const { stepName, stepText, environmentName } = useJourneyNames();
const { show: showMessage } = useToast();
const settings = useSettingsStore();
const boards = useBoardsStore();
const tokens = useThemeTokens();

const card = computed(() => props.item.card);
const priority = computed(() => CARD_PRIORITIES.find(({ value }) => value === card.value.priority));
const iconColor = (color: string) => ensureReadable(color, tokens.value.text, [tokens.value.background], 3);

// The step the user clicked, or otherwise the one to work on now
const chosen = ref<string | null>(null);
const step = computed<string>(() => {
  const { steps, current } = props.item.view;
  if (chosen.value && steps.some((view) => view.step === chosen.value)) return chosen.value;
  return current ?? steps.at(-1)!.step;
});
const stepView = computed(() => props.item.view.steps.find((view) => view.step === step.value)!);
const state = computed(() => stepView.value.state);
// It is done by deploying to its environments
const isRelease = computed(() => step.value === RELEASE_STEP);
const stateText = computed(() => {
  if (step.value === props.item.view.current) return t("pages.journey.here");
  if (state.value === "todo") return "";
  return t(state.value === "done" ? "pages.journey.stateDone" : "pages.journey.stateSkipped");
});

/** Why the step is as it is, so it is clear what the user set and what Kanri worked out. */
const reasonText = computed(() => {
  const { reason, isCurrent } = stepView.value;
  const column = props.item.column.title;
  if (reason) return t(`pages.journey.reason.${reason}`, { column });
  const { steps } = props.item.view;
  const before = steps.slice(0, steps.indexOf(stepView.value));
  return isCurrent && before.length > 0 && before.every((view) => view.reason === "column") ? t("pages.journey.reason.here", { column }) : "";
});

const change = (changes: Partial<CardJourney>) => {
  emit("change");
  boards.changeJourney(props.item.board.id, props.item.column.id, card.value.id!, changes);
};

const stepHeading = ref<HTMLElement | null>(null);
/** Moves the focus on when the button that had it is gone. */
const keepFocus = async (target: () => HTMLElement | null | undefined = () => stepHeading.value) => {
  await nextTick();
  if (document.activeElement === document.body) target()?.focus({ preventScroll: true });
};

/** Says what was done and offers to undo it. */
const announce = (message: string, before: CardJourney | undefined) => {
  const number = card.value.number!;
  showMessage(message, { label: t("components.toast.undo"), run: () => boards.restoreJourney(number, before) });
  keepFocus();
};

const setStep = (value: JourneyStepState, event: MouseEvent) => {
  // The next step's button takes the place of this one, so a double click would change two steps
  if (event.detail > 1) return;
  const changed = step.value;
  const name = stepName(changed, stepView.value.name);
  const before = card.value.journey;
  const wasFinished = props.item.view.isFinished;
  change({ steps: { ...before?.steps, [changed]: value } });
  // Finishing a step goes on to the next one; reopening one stays on it
  chosen.value = value === "todo" ? changed : null;
  nextTick(() => {
    const isFinishedNow = !wasFinished && props.item.view.isFinished;
    announce(isFinishedNow ? t("pages.journey.message.finished", { name: card.value.name }) : t(`pages.journey.message.${value}`, { step: name }), before);
  });
};

const changeDeployment = (environmentId: string, value: DeploymentChange) => {
  const environment = props.item.view.release!.environments.find(({ id }) => id === environmentId)!;
  const before = card.value.journey;
  emit("change");
  boards.setDeployment(props.item.board.id, props.item.column.id, card.value.id!, environmentId, value);
  announce(t(`pages.journey.message.${value}`, { step: environmentName(environment), environment: environmentName(environment) }), before);
};

const isSetByUser = computed(() => card.value.journey?.steps?.[step.value] !== undefined);
const resetStep = () => {
  const changed = step.value;
  const { [changed]: _, ...steps } = card.value.journey?.steps ?? {};
  change({ steps });
  chosen.value = changed;
  keepFocus();
};

const points = computed(() => card.value.journey?.points ?? []);
const stepPoints = computed(() => points.value.filter((point) => pointStep(point.step, props.item.view) === step.value));
const openElsewhere = computed(() => points.value.filter((point) => !point.finished && !stepPoints.value.includes(point)).length);
const pointLabel = computed(() => (step.value === "polish" ? "pages.journey.addFeedback" : "pages.journey.addPoint"));

const newPoint = ref("");
const addPoint = () => {
  const text = newPoint.value.trim();
  if (!text) return;
  chosen.value = step.value;
  change({ points: [...points.value, { id: generateUniqueID(), step: step.value, text, finished: false }] });
  newPoint.value = "";
};
const changePoint = (id: string, changes: Partial<JourneyPoint>) =>
  change({ points: points.value.map((point) => (point.id === id ? { ...point, ...changes } : point)) });

const pointField = ref<HTMLElement | null>(null);
const pointList = ref<HTMLElement | null>(null);
const removePoint = (id: string) => {
  const index = stepPoints.value.findIndex((point) => point.id === id);
  const before = card.value.journey;
  const { text } = stepPoints.value[index]!;
  chosen.value = step.value;
  change({ points: points.value.filter((point) => point.id !== id) });
  keepFocus(() => pointList.value?.children[Math.min(index, pointList.value.children.length - 1)]?.querySelector<HTMLElement>("input") ?? pointField.value);
  showMessage(t("pages.journey.message.pointRemoved", { text }), {
    label: t("components.toast.undo"),
    run: () => boards.restoreJourney(card.value.number!, before),
  });
};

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

/* Not really disabled, so the focus stays on a button that reaches the end of the list */
[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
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
