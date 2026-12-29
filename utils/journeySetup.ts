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

// Making a board's own journey: its steps, its environments and the step each column is.

import type { BoardJourney, Column, JourneyPart } from "@/types/kanban-types";
import { generateUniqueID } from "./idGenerator";
import { columnStage, environmentKey, plainName } from "./journey";
import { JOURNEY_STEP_VALUES, RELEASE_STEP } from "./journeyValues";

/** The step of each column by column ID: a step's ID, "finished", "none", or undefined to go by its name. */
export type ColumnSteps = Record<string, string | undefined>;

/** The steps with the release step only when there is something to deploy to. */
export const withEnvironments = (steps: JourneyPart[], environments: JourneyPart[]): JourneyPart[] => {
  if (environments.length === 0) return steps.filter(({ id }) => id !== RELEASE_STEP);
  if (steps.some(({ id }) => id === RELEASE_STEP)) return steps;
  const confirm = steps.findIndex(({ id }) => id === "confirm");
  const at = confirm === -1 ? steps.length : confirm;
  return [...steps.slice(0, at), { id: RELEASE_STEP }, ...steps.slice(at)];
};

const isWaitingName = (title: string) =>
  columnStage(title) === "ready" || /^(backlog|to ?do|ideas?|inbox|icebox|later|someday|blocked|on hold)\b/i.test(plainName(title));

/** A step for each column that work goes through, leaving out the ones before it starts and after it is finished. */
export const columnsAsSteps = (columns: Column[], environments: JourneyPart[]): BoardJourney & { columns: ColumnSteps } => {
  const stages = columns.map(({ title }) => columnStage(title));
  // Without a name it knows, the last column is where work ends and the first is where it waits
  const knowsFinished = stages.includes("finished");
  const isFinished = (i: number) =>
    knowsFinished ? stages[i] === "finished" : i > 0 && i === columns.length - 1 && stages[i] === "waiting";
  const isWaiting = (i: number) =>
    stages[i] === "closed" || isWaitingName(columns[i]!.title) || (i === 0 && columns.length > 2 && stages[i] === "waiting");

  const steps: JourneyPart[] = [];
  const places: ColumnSteps = {};
  for (const [i, column] of columns.entries()) {
    if (isFinished(i)) places[column.id] = "finished";
    else if (isWaiting(i)) places[column.id] = "none";
    else {
      const step = { id: generateUniqueID(), name: column.title };
      steps.push(step);
      places[column.id] = step.id;
    }
  }
  if (steps.length === 0) steps.push({ id: "build" });
  return { steps: withEnvironments(steps, environments), environments, columns: places };
};

/**
 * An ID for a new environment. It comes from the name, so a card moved to another board
 * keeps its releases to the environments both boards have.
 */
export const environmentId = (name: string, used: string[]): string => {
  const key = environmentKey(name);
  // Cards keep the states of steps and environments together, so their IDs must differ
  return key && !used.includes(key) && !(JOURNEY_STEP_VALUES as readonly string[]).includes(key) ? key : generateUniqueID();
};
