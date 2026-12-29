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
  <ol ref="list" class="stepper custom-scrollbar-horizontal" :aria-label="$t('pages.journey.stepsLabel')">
    <li v-for="({ step, name, state, isCurrent }, index) in steps" :key="step" :class="[`is-${state}`, { 'is-current': isCurrent }]">
      <button
        type="button"
        :aria-label="`${stepName(step, name)}: ${stateLabel(state, isCurrent)}`"
        :aria-pressed="step === selected"
        :aria-current="isCurrent ? 'step' : undefined"
        @click="$emit('select', step)"
      >
        <span class="dot">
          <PhCheck v-if="state === 'done'" weight="bold" class="size-4" />
          <PhMinus v-else-if="state === 'skipped'" weight="bold" class="size-4" />
          <template v-else>{{ index + 1 }}</template>
        </span>
        <span class="name">{{ stepName(step, name) }}</span>
      </button>
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { JourneyStepState } from "@/types/kanban-types";
import type { JourneyStepView } from "@/utils/journey";
import { PhCheck, PhMinus } from "@phosphor-icons/vue";
import { useResizeObserver } from "@vueuse/core";

const props = defineProps<{ steps: JourneyStepView[]; selected: string }>();
defineEmits<{ select: [step: string] }>();

const { t } = useI18n();
const { stepName } = useJourneyNames();

// With less room than steps, keep the selected one in view
const list = ref<HTMLElement | null>(null);
const center = () => {
  const row = list.value;
  const step = row?.querySelector<HTMLElement>("[aria-pressed='true']")?.parentElement;
  if (row && step) row.scrollLeft = step.offsetLeft - (row.clientWidth - step.clientWidth) / 2;
};
useResizeObserver(list, center);
watch(() => props.selected, center, { flush: "post" });

const stateLabel = (state: JourneyStepState, isCurrent: boolean) => {
  if (isCurrent) return t("pages.journey.stateCurrent");
  return t({ done: "pages.journey.stateDone", skipped: "pages.journey.stateSkipped", todo: "pages.journey.stateTodo" }[state]);
};
</script>

<style scoped>
.stepper {
  position: relative;
  display: flex;
  padding: 4px 0 8px;
  overflow-x: auto;
}

li {
  position: relative;
  flex: 1 0 74px;
}

/* The line from the step before */
li:not(:first-child)::before {
  position: absolute;
  top: 18px;
  right: 50%;
  width: 100%;
  height: 3px;
  background-color: var(--border);
  content: "";
  pointer-events: none;
}

li.is-done:not(:first-child)::before {
  background-color: var(--accent);
}

button {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 4px 2px;
  border-radius: 8px;
  color: var(--text-dim);
  font-size: 13px;
  line-height: 1.25;
}

.dot {
  position: relative;
  z-index: 1;
  display: grid;
  width: 32px;
  height: 32px;
  border: 2px solid var(--text-dim);
  border-radius: 50%;
  background-color: var(--bg-primary);
  color: var(--text);
  font-weight: 600;
  place-items: center;
}

.is-done .dot {
  border-color: var(--accent);
  background-color: var(--accent);
  color: var(--on-accent);
}

.is-skipped .dot {
  border-style: dashed;
}

.is-skipped .name {
  text-decoration: line-through;
}

.is-current .dot {
  border: 3px solid var(--accent);
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}

.is-current button {
  color: var(--text);
  font-weight: 600;
}

button[aria-pressed="true"] .name {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 5px;
}

button:hover .name {
  color: var(--text);
}
</style>
