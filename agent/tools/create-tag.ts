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

// Adding a tag to a board. A tag of the same name, ignoring case and
// surrounding spaces, is returned instead of a duplicate.

import { createTag as newTag } from "@/utils/cardTags";
import { serializeTag } from "../cards";
import { findBoard } from "../lookup";
import type { ToolImplementation } from "./tool";

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const createTag = (async ({ boardId, name, color }, { boards }) => {
  const board = findBoard(boards, boardId);
  const existing = board.globalTags?.find((tag) => sameName(tag.text, name));
  if (existing) return { tag: serializeTag(existing), created: false };

  const tag = newTag(name);
  boards.addGlobalTag(board.id, tag);
  // Coloured as the tag editor colours it, style included
  if (color) boards.setGlobalTagColor(board.id, tag.id!, color.toLowerCase());
  await boards.whenSaved();
  return { tag: serializeTag(findBoard(boards, boardId).globalTags!.find((t) => t.id === tag.id)!), created: true };
}) satisfies ToolImplementation<"kanri_create_tag">;
