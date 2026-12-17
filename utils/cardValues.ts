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

// The values a card's fields can take, with no UI attached, so code that must
// stay light (the agent tool catalogue, bundled into the helper program) can
// share them with the app. Icons and colours are in utils/cardFields.ts.

/** The name that makes a card a divider. */
export const DIVIDER_NAME = "---";

/** A divider is a card named `---`: it holds no work, so it has no card number. */
export const isDivider = (card: { name: string }) => card.name === DIVIDER_NAME;

export const CARD_TYPE_VALUES = ["story", "task", "bug"] as const;

export const CARD_PRIORITY_VALUES = ["urgent", "high", "medium", "low"] as const;
