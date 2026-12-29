/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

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
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import type { JourneyView } from "@/utils/journey";
import { JOURNEY_ENVIRONMENT_VALUES, JOURNEY_STEP_VALUES } from "@/utils/journeyValues";

/** Names of steps and environments: what the user called them, or the translated name of a built-in one. */
export const useJourneyNames = () => {
  const { t } = useI18n();
  const isStep = (id: string) => (JOURNEY_STEP_VALUES as readonly string[]).includes(id);
  const isEnvironment = (id: string) => (JOURNEY_ENVIRONMENT_VALUES as readonly string[]).includes(id);

  const stepName = (id: string, name?: string) => name || (isStep(id) ? t(`pages.journey.steps.${id}.name`) : id);
  const environmentName = ({ id, name }: { id: string; name?: string }) =>
    name || (isEnvironment(id) ? t(`pages.journey.environments.${id}`) : id);

  return {
    stepName,
    environmentName,
    /** What to do in a built-in step. One the user renamed may mean something else. */
    stepText: (id: string, name?: string) => (!name && isStep(id) ? t(`pages.journey.steps.${id}.text`) : ""),
    /** Where a card is, such as "Release, on Stage, 4 of 7 steps". */
    progressText: ({ steps, passed, release }: JourneyView) => {
      const current = steps.find(({ isCurrent }) => isCurrent);
      if (!current) return t("pages.journey.finished");
      const progress = { step: stepName(current.step, current.name), passed, total: steps.length };
      if (!release?.last) return t("pages.journey.progress", progress);
      return t("pages.journey.progressOn", { ...progress, environment: environmentName(release.last) });
    },
  };
};
