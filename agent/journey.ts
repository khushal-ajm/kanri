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

// A card's journey, as agents see it: the step it is at, where it is deployed,
// and the feedback the user wrote on its steps.

import type { Board, Card, Column, JourneyPart } from "@/types/kanban-types";
import { isOnJourney, journeyView, pointStep, type EnvironmentView } from "@/utils/journey";
import type { JOURNEY_ENVIRONMENT_VALUES, JOURNEY_STEP_VALUES } from "@/utils/journeyValues";
import { isoDate } from "./cards";

/** What the built-in steps and environments are called. Agents read English, whatever language Kanri is in. */
const builtInNames: Record<(typeof JOURNEY_STEP_VALUES)[number] | (typeof JOURNEY_ENVIRONMENT_VALUES)[number], string> = {
  decide: "Decide",
  build: "Build",
  commit: "Commit",
  polish: "Polish and feedback",
  merge: "Merge",
  release: "Release",
  confirm: "Confirm",
  dev: "Dev",
  qa: "QA",
  stage: "Stage",
  prod: "Production",
};

export const journeyPartName = ({ id, name }: JourneyPart) =>
  name || (Object.hasOwn(builtInNames, id) ? builtInNames[id as keyof typeof builtInNames] : id);

const stepStates = { done: "done", skipped: "notNeeded", todo: "todo" } as const;
const environmentStates = { done: "deployed", skipped: "notNeeded", todo: "notDeployed" } as const;

export const serializeEnvironment = (environment: EnvironmentView) => ({
  id: environment.id,
  name: journeyPartName(environment),
  state: environmentStates[environment.state],
  deployedAt: isoDate(environment.deployedAt),
});

export const journeyDetail = (card: Card, column: Column, board: Board) => {
  const view = journeyView(card, column, board);
  return {
    isOnJourney: isOnJourney(card, column, board),
    isFinished: view.isFinished,
    finishedAt: isoDate(card.journey?.finishedAt),
    currentStep: view.current,
    steps: view.steps.map(({ step, name, state }) => ({ id: step, name: journeyPartName({ id: step, name }), state: stepStates[state] })),
    environments: (view.release?.environments ?? []).map(serializeEnvironment),
    lastDeployedTo: view.release?.last?.id ?? null,
    feedback: (card.journey?.points ?? []).map(({ id, step, text, finished }) => ({ id, step: pointStep(step, view), text, finished })),
  };
};
