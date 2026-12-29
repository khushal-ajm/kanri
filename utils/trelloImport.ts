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

import { generateUniqueID } from "@/utils/idGenerator";
import { isWebUrl } from "@/utils/attachments";
import type { Attachment } from "@/types/kanban-types";

/** A Trello card's attachments as links. Files uploaded to Trello need a Trello login, so they come in as links too. */
export const trelloLinks = (
  attachments: ({ name: string; url: string; date: string } | null)[] | undefined,
): Attachment[] =>
  (attachments ?? []).flatMap((attachment) =>
    attachment && isWebUrl(attachment.url)
      ? [{ id: generateUniqueID(), kind: "link" as const, name: attachment.name || attachment.url, url: attachment.url, addedBy: "user" as const, createdAt: attachment.date }]
      : [],
  );
