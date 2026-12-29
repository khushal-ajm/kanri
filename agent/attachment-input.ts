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

// Attachments as they travel. An agent names a path; the helper checks and
// copies that file, then names only its staging ID to Kanri. Kanri never
// takes a path from the socket.

import { z } from "zod/v4";
import { cleanFileName, isFileId, isWebUrl } from "../utils/attachments";

export const maxAttachmentsPerCall = 20;
/** Most characters in a name. */
const maxAttachmentNameLength = 200;

const name = z.string().trim().min(1).max(maxAttachmentNameLength);
const url = z.string().max(4096).refine(isWebUrl, "Expected a web address that starts with http:// or https://");

/** What agents send. */
export const attachmentsInput = z
  .array(
    z
      .strictObject({
        path: z.string().min(1).max(4096).optional()
          .describe("A file on this computer, absolute or relative to your project folder. It must be in the project or a temporary folder. Kanri keeps its own copy."),
        url: url.optional().describe("A web link, instead of path. Kanri doesn't download it."),
        name: name.optional().describe("The name to show. Defaults to the file's name or the address."),
      })
      .refine((item) => (item.path === undefined) !== (item.url === undefined), "Give either path or url, not both"),
  )
  .min(1)
  .max(maxAttachmentsPerCall)
  .describe(`1 to ${maxAttachmentsPerCall} files or links, each with either path or url. Any type and size of file. Never attach secrets: only the user can remove an attachment.`);

/** What the helper sends on to Kanri. */
export const stagedAttachments = z
  .array(
    z.union([
      z.strictObject({
        stagingId: z.string().refine(isFileId),
        // Cleaning leaves no folder in a name, and a clean name stays as it is, as import requires
        fileName: z.string().refine((fileName) => cleanFileName(fileName) === fileName),
        name: name.optional(),
        size: z.number().int().nonnegative(),
        sha256: z.string().regex(/^[0-9a-f]{64}$/),
      }),
      z.strictObject({ url, name: name.optional() }),
    ]),
  )
  .min(1)
  .max(maxAttachmentsPerCall);

export type AttachmentInput = z.output<typeof attachmentsInput>[number];
export type StagedAttachment = z.output<typeof stagedAttachments>[number];
