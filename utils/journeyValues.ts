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

/** The steps of a card's journey, in order. Release steps are named after their environment. */
export const JOURNEY_STEP_VALUES = [
  "decide",
  "build",
  "commit",
  "polish",
  "merge",
  "dev",
  "qa",
  "stage",
  "prod",
  "confirm",
] as const;

export const JOURNEY_STEP_STATE_VALUES = ["done", "skipped", "todo"] as const;
