/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00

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

import type { Tag } from "@/types/kanban-types";
import { generateUniqueID } from "./idGenerator";

/**
 * Finds the board tag that typed text means: one with exactly that name, or the
 * only one that starts with it. Returns null when the text is a new tag.
 */
export const findMatchingTag = (text: string, boardTags: Tag[]): Tag | null => {
  const name = text.trim();
  if (!name) return null;

  const exact = boardTags.find((tag) => tag.text === name);
  if (exact) return exact;

  const startingWith = boardTags.filter((tag) =>
    tag.text.toLowerCase().startsWith(name.toLowerCase())
  );
  return startingWith.length === 1 ? startingWith[0]! : null;
};

export const createTag = (text: string): Tag => ({ id: generateUniqueID(), text: text.trim() });
