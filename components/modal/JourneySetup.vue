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
  <Modal
    :open="open"
    :title="$t('modals.journeySetup.title', { boardName: board.title })"
    :click-outside-to-close="false"
    panel-class="modal-default w-[40rem]"
    @closeModal="$emit('closeModal')"
  >
    <template #content>
      <form class="flex flex-col gap-6" @submit.prevent="save">
        <div>
          <p class="text-dim-2">{{ $t("modals.journeySetup.description") }}</p>
          <div class="mt-3 flex flex-wrap items-center gap-2" role="group" :aria-label="$t('modals.journeySetup.startFrom')">
            <span class="text-dim">{{ $t("modals.journeySetup.startFrom") }}</span>
            <button type="button" class="outline-button h-9 px-3" :disabled="board.columns.length === 0" @click="useColumns">
              {{ $t("modals.journeySetup.fromColumns") }}
            </button>
            <button type="button" class="outline-button h-9 px-3" @click="fill(builtInJourney, {})">
              {{ $t("modals.journeySetup.software") }}
            </button>
            <button type="button" class="outline-button h-9 px-3" @click="useSimple">
              {{ $t("modals.journeySetup.simple") }}
            </button>
          </div>
        </div>

        <section>
          <h2 class="font-semibold">{{ $t("modals.journeySetup.environments") }}</h2>
          <p class="text-dim mb-2 text-[13px]">{{ $t("modals.journeySetup.environmentsText") }}</p>
          <JourneyNameList
            v-model="environments"
            :label="$t('modals.journeySetup.environments')"
            :add-label="$t('modals.journeySetup.addEnvironment')"
          />
        </section>

        <section>
          <h2 class="font-semibold">{{ $t("modals.journeySetup.steps") }}</h2>
          <p class="text-dim mb-2 text-[13px]">{{ $t("modals.journeySetup.stepsText") }}</p>
          <JourneyNameList
            v-model="steps"
            :label="$t('modals.journeySetup.steps')"
            :add-label="$t('modals.journeySetup.addStep')"
            :fixed-id="RELEASE_STEP"
          />
        </section>

        <section v-if="board.columns.length > 0">
          <h2 class="font-semibold">{{ $t("modals.journeySetup.columns") }}</h2>
          <p class="text-dim mb-2 text-[13px]">{{ $t("modals.journeySetup.columnsText") }}</p>
          <ul class="flex flex-col gap-2">
            <li v-for="column in board.columns" :key="column.id" class="flex items-center gap-3">
              <label class="min-w-0 flex-1 truncate" :for="`${id}-${column.id}`">{{ column.title }}</label>
              <span class="relative w-1/2 shrink-0">
                <select
                  :id="`${id}-${column.id}`"
                  class="field h-9 w-full cursor-pointer appearance-none truncate pl-3 pr-9"
                  :value="placeOf(column.id)"
                  @change="columnSteps[column.id] = ($event.target as HTMLSelectElement).value || undefined"
                >
                  <option value="">{{ $t(`modals.journeySetup.${automatic(column.title)}`) }}</option>
                  <option value="none">{{ $t("modals.editCard.journey.off") }}</option>
                  <option v-for="step in namedSteps" :key="step.id" :value="step.id">{{ step.name }}</option>
                  <option value="finished">{{ $t("pages.journey.finished") }}</option>
                </select>
                <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-[11px] size-3.5" />
              </span>
            </li>
          </ul>
        </section>

        <p v-if="namedSteps.length === 0" class="text-danger" role="alert">{{ $t("modals.journeySetup.noSteps") }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <button v-if="isCustomised" type="button" class="quiet-button mr-auto h-9 px-3" @click="reset">
            {{ $t("modals.journeySetup.reset") }}
          </button>
          <button type="button" class="outline-button ml-auto h-9 px-4" @click="$emit('closeModal')">
            {{ $t("general.cancelAction") }}
          </button>
          <button type="submit" class="primary-button h-9 px-4" :disabled="namedSteps.length === 0">
            {{ $t("modals.journeySetup.save") }}
          </button>
        </div>
      </form>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Board, BoardJourney, JourneyPart } from "@/types/kanban-types";
import { builtInJourney, columnStage, journeyOfBoard } from "@/utils/journey";
import { columnsAsSteps, environmentId, withEnvironments, type ColumnSteps } from "@/utils/journeySetup";
import { RELEASE_STEP } from "@/utils/journeyValues";
import { PhCaretDown } from "@phosphor-icons/vue";

const props = defineProps<{ open: boolean; board: Board }>();
const emit = defineEmits<{ closeModal: []; save: [journey: BoardJourney | null, columnSteps: ColumnSteps] }>();

const id = useId();
const { t } = useI18n();
const { stepName, environmentName } = useJourneyNames();

// A draft: nothing changes on the board until it is saved
type Named = { id: string; name: string };
const steps = ref<Named[]>([]);
const environments = ref<Named[]>([]);
const columnSteps = ref<ColumnSteps>({});

const nameStep = (step: JourneyPart): Named => ({ id: step.id, name: stepName(step.id, step.name) });
const fill = (journey: BoardJourney, columns: ColumnSteps) => {
  steps.value = journey.steps.map(nameStep);
  environments.value = journey.environments.map((environment) => ({ id: environment.id, name: environmentName(environment) }));
  columnSteps.value = { ...columns };
};
const savedColumnSteps = () => Object.fromEntries(props.board.columns.map((column) => [column.id, column.journeyStep]));
watch(
  () => [props.open, props.board.id],
  () => props.open && fill(journeyOfBoard(props.board), savedColumnSteps()),
  { immediate: true },
);

const useColumns = () => {
  const { columns, ...journey } = columnsAsSteps(props.board.columns, environments.value);
  fill(journey, columns);
};
const useSimple = () =>
  fill(
    {
      steps: [{ id: "decide" }, { id: "build", name: t("modals.journeySetup.simpleDo") }, { id: "confirm", name: t("modals.journeySetup.simpleCheck") }],
      environments: [],
    },
    {},
  );

// The release step comes and goes with the environments
watch(
  () => environments.value.length > 0,
  () => {
    const known = new Map(steps.value.map((step) => [step.id, step]));
    steps.value = withEnvironments(steps.value, environments.value).map((step) => known.get(step.id) ?? nameStep({ id: step.id }));
  },
);

const named = (items: Named[]) => items.map((item) => ({ id: item.id, name: item.name.trim() })).filter(({ name }) => name);
const namedSteps = computed(() => named(steps.value));

const placeOf = (columnId: string) => {
  const place = columnSteps.value[columnId];
  return place === "finished" || place === "none" || namedSteps.value.some((step) => step.id === place) ? place : "";
};

/** What the column's name comes to when nothing is chosen. */
const automatic = (title: string) => {
  const stage = columnStage(title);
  if (stage === "finished") return "automaticFinished";
  return ["progress", "review", "testing"].includes(stage) ? "automaticOn" : "automaticOff";
};

const isCustomised = computed(() => !!props.board.journey || props.board.columns.some((column) => column.journeyStep));

const save = () => {
  if (namedSteps.value.length === 0) return;
  // A built-in name is not saved, so it stays translated
  const part = ({ id, name }: Named, builtInName: string): JourneyPart => (name === builtInName ? { id } : { id, name });

  const existing = new Set(journeyOfBoard(props.board).environments.concat(builtInJourney.environments).map((environment) => environment.id));
  const used = [...steps.value, ...environments.value].map((item) => item.id);
  const savedEnvironments = named(environments.value).map((environment) => {
    if (existing.has(environment.id)) return part(environment, environmentName({ id: environment.id }));
    const newId = environmentId(environment.name, used);
    used.push(newId);
    return { id: newId, name: environment.name };
  });
  const savedSteps = withEnvironments(
    namedSteps.value.map((step) => part(step, stepName(step.id))),
    savedEnvironments,
  );
  const places = Object.fromEntries(props.board.columns.map((column) => [column.id, placeOf(column.id) || undefined]));
  emit("save", { steps: savedSteps, environments: savedEnvironments }, places);
  emit("closeModal");
};

const reset = () => {
  emit("save", null, {});
  emit("closeModal");
};
</script>
