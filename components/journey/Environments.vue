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
    <p class="font-semibold">{{ summary }}</p>
    <p v-if="release.next" class="text-dim text-[13px]">
      {{ $t("pages.journey.release.next", { environment: environmentName(release.next) }) }}
    </p>
    <ol class="mt-1.5" :aria-label="$t('pages.journey.release.label')">
      <li v-for="environment in release.environments" :key="environment.id" :class="`is-${environment.state}`">
        <span class="mark">
          <PhCheck v-if="environment.state === 'done'" weight="bold" class="size-3" />
          <PhMinus v-else-if="environment.state === 'skipped'" weight="bold" class="size-3" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block font-medium [overflow-wrap:anywhere]">{{ environmentName(environment) }}</span>
          <span class="text-dim block text-[13px]">{{ statusOf(environment) }}</span>
        </span>
        <span class="flex flex-wrap justify-end gap-1.5">
          <button
            v-for="action in actionsOf(environment)"
            :key="action.name"
            type="button"
            class="outline-button h-8 px-2.5 text-[13px]"
            :aria-label="`${environmentName(environment)}: ${$t(`pages.journey.release.${action.name}`)}`"
            @click="$emit('change', environment.id, action.change)"
          >
            {{ $t(`pages.journey.release.${action.name}`) }}
          </button>
        </span>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
import { formatPastDay } from "@/utils/dueDate";
import type { DeploymentChange, EnvironmentView, ReleaseView } from "@/utils/journey";
import { PhCheck, PhMinus } from "@phosphor-icons/vue";

const props = defineProps<{ release: ReleaseView }>();
defineEmits<{ change: [environmentId: string, change: DeploymentChange] }>();

const { t, locale } = useI18n();
const { environmentName } = useJourneyNames();

const summary = computed(() => {
  const { last } = props.release;
  if (!last) return t("pages.journey.release.nowhere");
  const environment = environmentName(last);
  if (!last.deployedAt) return t("pages.journey.release.last", { environment });
  return t("pages.journey.release.lastOn", { environment, date: formatPastDay(last.deployedAt, locale.value) });
});

const statusOf = ({ state, deployedAt }: EnvironmentView) => {
  if (state === "todo") return t("pages.journey.release.missing");
  if (state === "skipped") return t("pages.journey.release.skipped");
  if (!deployedAt) return t("pages.journey.release.undated");
  return t("pages.journey.release.deployedOn", { date: formatPastDay(deployedAt, locale.value) });
};

const actionsOf = ({ state }: EnvironmentView): { name: string; change: DeploymentChange }[] => {
  if (state === "todo") return [{ name: "deployed", change: "deployed" }, { name: "notNeeded", change: "skipped" }];
  if (state === "skipped") return [{ name: "undo", change: "clear" }];
  return [{ name: "again", change: "deployed" }, { name: "undo", change: "clear" }];
};
</script>

<style scoped>
li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--border);
}

.mark {
  display: grid;
  flex: none;
  width: 20px;
  height: 20px;
  border: 2px solid var(--text-dim);
  border-radius: 50%;
  place-items: center;
}

.is-done .mark {
  border-color: var(--accent);
  background-color: var(--accent);
  color: var(--on-accent);
}

.is-skipped .mark {
  border-style: dashed;
}
</style>
