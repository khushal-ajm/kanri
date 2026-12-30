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

import { z } from "zod";
import { maxBlockedBy } from "@/utils/cardLinks";
import { FILTER_FIELDS } from "@/utils/cardFilter";
import { hasCommentText, maxCommentLength } from "@/utils/comments";
import { cleanFileName, fileKind, isBareFileName, isFileId, isWebUrl } from "@/utils/attachments";
import { JOURNEY_STEP_STATE_VALUES } from "@/utils/journeyValues";

export const kanriThemeSchema = z.object({
  accent: z.string(),
  accentDarker: z.string(),
  bgPrimary: z.string(),
  elevation1: z.string(),
  elevation2: z.string(),
  elevation3: z.string(),
  text: z.string(),
  textButtons: z.string(),
  textD1: z.string(),
  textD2: z.string(),
  textD3: z.string(),
  textD4: z.string(),
});

const kanriTagSchema = z.object({
  id: z.string().optional(),
  text: z.string(),
  color: z.string().optional().nullable(),
  style: z.string().optional(),
});

const kanriCommentSchema = z.object({
  id: z.string(),
  author: z.enum(["user", "agent"]),
  agentName: z.string().optional(),
  text: z.string().max(maxCommentLength),
  createdAt: z.string(),
  editedAt: z.string().optional(),
});

const isDate = (value: string) => !Number.isNaN(Date.parse(value));

const kanriAttachmentSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(["file", "link"]),
    name: z.string().min(1),
    commentId: z.string().optional(),
    addedBy: z.enum(["user", "agent"]),
    agentName: z.string().optional(),
    createdAt: z.string().refine(isDate),
    fileId: z.string().refine(isFileId).optional(),
    fileName: z.string().refine(isBareFileName).refine((name) => cleanFileName(name) === name).optional(),
    size: z.number().nonnegative().optional(),
    sha256: z.string().optional(),
    url: z.string().refine(isWebUrl).optional(),
  })
  .refine((a) => (a.kind === "link" ? !!a.url : !!a.fileId && !!a.fileName));

type ParsedAttachments = {
  comments?: z.infer<typeof kanriCommentSchema>[];
  attachments?: z.infer<typeof kanriAttachmentSchema>[];
  coverId?: string;
};

/** Drops links between a card's comments, attachments and cover that lead nowhere, and repeated attachment IDs. */
const withAttachmentLinks = <T extends ParsedAttachments>(card: T): T => {
  const commentIds = new Set(card.comments?.map((comment) => comment.id));
  // The first attachment with an ID is kept; later ones with the same ID are dropped
  const unique = card.attachments?.filter((attachment, index, all) => all.findIndex((other) => other.id === attachment.id) === index);
  const attachments = unique?.map(({ commentId, ...rest }) =>
    commentId !== undefined && commentIds.has(commentId) ? { ...rest, commentId } : rest,
  );
  const withFiles = new Set(attachments?.map((a) => ("commentId" in a ? a.commentId : undefined)));
  const result = { ...card };
  if (attachments) result.attachments = attachments;
  if (card.comments) result.comments = card.comments.filter((c) => hasCommentText(c.text) || withFiles.has(c.id));
  // A cover is only ever an image file
  if (!attachments?.some((a) => a.id === card.coverId && fileKind(a) === "image")) delete result.coverId;
  return result;
};

/** An object that keeps only the entries whose value it can read. */
const readableEntries = <T>(value: z.ZodType<T>) =>
  z.record(z.unknown()).transform((entries) =>
    Object.fromEntries(
      Object.entries(entries).flatMap(([key, entry]) => {
        const parsed = value.safeParse(entry);
        return parsed.success ? [[key, parsed.data] as const] : [];
      }),
    ),
  );

const kanriJourneyPointSchema = z.object({
  id: z.string(),
  step: z.string(),
  text: z.string(),
  finished: z.boolean(),
});

// Each part it can't read is dropped by itself, so the rest of what the user set is kept
const kanriJourneySchema = z.object({
  isOn: z.boolean().optional().catch(undefined),
  position: z.number().optional().catch(undefined),
  // Any step or environment: a board can have its own
  steps: readableEntries(z.enum(JOURNEY_STEP_STATE_VALUES)).optional().catch(undefined),
  releases: readableEntries(z.string().refine(isDate)).optional().catch(undefined),
  points: z
    .array(kanriJourneyPointSchema.nullable().catch(null))
    .transform((points) => points.filter((point) => point !== null))
    .optional()
    .catch(undefined),
  finishedAt: z
    .string()
    .refine(isDate)
    .optional()
    .catch(undefined),
});

const kanriJourneyPartSchema = z.object({ id: z.string().min(1), name: z.string().optional() });

const kanriBoardJourneySchema = z.object({
  steps: z.array(kanriJourneyPartSchema).min(1),
  environments: z.array(kanriJourneyPartSchema),
});

const kanriCardSchema = z.object({
  color: z.string().optional(),
  description: z.string().optional(),
  id: z.string().optional(),
  name: z.string(),
  // Imported cards are renumbered anyway, so an invalid number is dropped rather than rejected
  number: z.number().int().positive().optional().catch(undefined),
  tasks: z
    .array(
      z.object({
        id: z.string().optional(),
        finished: z.boolean(),
        name: z.string(),
      })
    )
    .optional(),
  dueDate: z.string().optional().nullable(),
  isDueDateCounterRelative: z.boolean().optional(),
  isDueDateCompleted: z.boolean().optional(),
  // A value this version does not know is left out, instead of rejecting the whole file
  type: z.enum(["story", "task", "bug"]).optional().catch(undefined),
  priority: z.enum(["urgent", "high", "medium", "low"]).optional().catch(undefined),
  tags: z.array(kanriTagSchema).optional().nullable(),
  // A comment it can't read is dropped, instead of rejecting the whole file
  comments: z
    .array(z.unknown())
    .transform((comments) => comments.flatMap((comment) => kanriCommentSchema.safeParse(comment).data ?? []))
    .optional(),
  // An attachment it can't read or trust is dropped, instead of rejecting the whole file
  attachments: z
    .array(z.unknown())
    .transform((attachments) => attachments.flatMap((attachment) => kanriAttachmentSchema.safeParse(attachment).data ?? []))
    .optional()
    .catch(undefined),
  coverId: z.string().optional().catch(undefined),
  // Card links, by card number; renumbered with the cards on import
  // Repeats are removed and the list cut to the limit, so a hand-edited list still imports
  blockedBy: z
    .array(z.number().int().positive())
    .transform((numbers) => [...new Set(numbers)].slice(0, maxBlockedBy))
    .optional()
    .catch(undefined),
  parent: z.number().int().positive().optional().catch(undefined),
  // Without a journey it can read, the steps can still be read from the column and tags
  journey: kanriJourneySchema.optional().catch(undefined),
}).transform(withAttachmentLinks);

const kanriColumnSchema = z.object({
  cards: z.array(kanriCardSchema),
  id: z.string(),
  title: z.string(),
  journeyStep: z.string().optional().catch(undefined),
});

const kanriBoardBackgroundSchema = z
  .object({
    blur: z.string(),
    brightness: z.string(),
    src: z.string(),
  })
  .optional()
  .nullable();

export const kanriFilterSchema = z.object({
  text: z.string(),
  conditions: z.array(
    z.object({
      field: z.enum(FILTER_FIELDS),
      not: z.boolean(),
      values: z.array(z.string()).min(1),
      match: z.enum(["any", "all"]),
    })
  ),
});

const kanriSavedFilterSchema = kanriFilterSchema.extend({ id: z.string().min(1), name: z.string().min(1) });

export const kanriBoardSchema = z.object({
  globalTags: z.array(kanriTagSchema).optional().nullable(),
  background: kanriBoardBackgroundSchema,
  columns: z.array(kanriColumnSchema),
  // Without a journey it can read, its cards go through the built-in steps
  journey: kanriBoardJourneySchema.optional().catch(undefined),
  // A saved filter it can't read is dropped, instead of rejecting the whole file
  savedFilters: z
    .array(z.unknown())
    .transform((filters) => filters.flatMap((filter) => kanriSavedFilterSchema.safeParse(filter).data ?? []))
    .optional()
    .catch(undefined),
  id: z.string(),
  lastEdited: z.string().optional(),
  createdAt: z.string().optional(),
  title: z.string(),
});

export const kanbanElectronBoardSchema = z.object({
  id: z.string(),
  lists: z.array(kanriColumnSchema),
  title: z.string(),
});

export const kanriJsonSchema = z.object({
  // The theme is only saved once it is changed, so an export can hold null for it
  activeTheme: z.string().optional().nullable(),
  animationsEnabled: z.boolean().optional().nullable(),
  boardSortingOption: z.string().optional().nullable(),
  boards: z.array(kanriBoardSchema),
  colors: kanriThemeSchema.optional().nullable(),
  columnZoomLevel: z.number().optional().nullable(),
  lastInstalledVersion: z.string().optional().nullable(),
  // The highest card number handed out; imports never go below it
  lastCardNumber: z.number().int().nonnegative().optional().nullable().catch(undefined),
  savedCustomTheme: kanriThemeSchema.optional().nullable(),
  reverseSorting: z.boolean().optional().nullable(),
  addToTopOfColumnButtonEnabled: z.boolean().optional().nullable(),
  displayColumnCardCountEnabled: z.boolean().optional().nullable(),
  sidebarCollapsed: z.boolean().optional().nullable(),
  // If enabled, newly created due dates default to relative countdown mode
  defaultRelativeDueDatesEnabled: z.boolean().optional().nullable(),
  agentAccessEnabled: z.boolean().optional().nullable(),
  pins: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        pinIcon: z.string().optional(),
        pinIconText: z.string().optional(),
      })
    )
    .optional()
    .nullable(),
});

export const kanbanElectronJsonSchema = z.object({
  activeTheme: z.string(),
  boards: z.array(kanbanElectronBoardSchema),
  colors: kanriThemeSchema,
  columnZoomLevel: z.string().optional(),
});

export const trelloJsonSchema = z.object({
  cards: z.array(
    z.object({
      labels: z.array(
        z.object({
          id: z.string(),
          idBoard: z.string(),
          name: z.string(),
          color: z.string(),
          uses: z.number(),
        })
      ),
      due: z.string().nullable(),
      closed: z.boolean(),
      desc: z.string(),
      id: z.string(),
      idChecklists: z.array(z.string()),
      idList: z.string(),
      name: z.string(),
      // An unexpected shape only loses the links, never the import
      attachments: z
        .array(z.object({ name: z.string(), url: z.string(), date: z.string() }).nullable().catch(null))
        .optional()
        .catch(undefined),
    })
  ),
  checklists: z.array(
    z.object({
      checkItems: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          state: z.string(),
        })
      ),
      id: z.string(),
      idBoard: z.string(),
      idCard: z.string(),
    })
  ),
  labels: z.array(
    z.object({
      id: z.string(),
      idBoard: z.string(),
      name: z.string(),
      color: z.string(),
      uses: z.number(),
    })
  ),
  lists: z.array(
    z.object({
      closed: z.boolean(),
      id: z.string(),
      name: z.string(),
    })
  ),
  name: z.string(),
});
