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

import { environmentKey, journeyOfBoard } from "@/utils/journey";
import { journeyDetail, journeyPartName } from "../journey";
import { findCard } from "../lookup";
import { AgentError, type ToolImplementation } from "./tool";

/** How far an agent's clock may run ahead of this computer's. */
const clockDifferenceMs = 60_000;

// The journey is left out of the card's version, so this needs none: an edit
// made meanwhile must not leave a real deployment unrecorded.
export const recordDeployment = (async (input, { boards }) => {
  const { board, column, card } = findCard(boards, input.cardNumber);
  const { environments } = journeyOfBoard(board);
  if (environments.length === 0)
    throw new AgentError(`The board "${board.title}" has no environments. Ask the user to add them with Edit steps on My journey.`);

  const key = environmentKey(input.environment);
  const environment =
    environments.find(({ id }) => id === input.environment) ??
    environments.find((part) => environmentKey(journeyPartName(part)) === key || environmentKey(part.id) === key);
  if (!environment) {
    const known = environments.map((part) => `${journeyPartName(part)} (${part.id})`).join(", ");
    throw new AgentError(`The board "${board.title}" has no environment "${input.environment}". It has: ${known}.`);
  }

  const read = () => {
    const journey = journeyDetail(card, column, board);
    return { journey, environment: journey.environments.find(({ id }) => id === environment.id)! };
  };
  const { state, deployedAt } = read().environment;
  const at = input.deployedAt ? new Date(input.deployedAt) : new Date();
  if (at.getTime() > Date.now() + clockDifferenceMs) throw new AgentError("deployedAt is in the future: record a deployment once it has happened");
  if (deployedAt && at < new Date(deployedAt))
    throw new AgentError(`#${input.cardNumber} already has a later deployment to ${journeyPartName(environment)}, at ${deployedAt}. Nothing was changed.`);

  boards.setDeployment(board.id, column.id, card.id!, environment.id, "deployed", at);
  await boards.whenSaved();
  return { cardNumber: input.cardNumber, ...read(), previous: { state, deployedAt } };
}) satisfies ToolImplementation<"kanri_record_deployment">;
