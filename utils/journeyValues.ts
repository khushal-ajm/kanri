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

/** The step that is done by deploying to a board's environments, one after the other. */
export const RELEASE_STEP = "release";

/** The built-in steps of a card's journey, in order, for boards that have not chosen their own. */
export const JOURNEY_STEP_VALUES = [
  "decide",
  "build",
  "commit",
  "polish",
  "merge",
  RELEASE_STEP,
  "confirm",
] as const;

/** The built-in environments, in the order work is deployed to them. */
export const JOURNEY_ENVIRONMENT_VALUES = ["dev", "qa", "stage", "prod"] as const;

export const JOURNEY_STEP_STATE_VALUES = ["done", "skipped", "todo"] as const;
