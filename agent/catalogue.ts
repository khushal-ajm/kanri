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

// The shared tool catalogue: every tool an agent can call, with its
// description, input schema and annotations. The helper program lists tools
// from it, even while Kanri is closed, and the agent request handler
// validates input against the same schemas, so the two cannot drift apart.
//
// To add a tool, add an entry here, then its implementation in agent/tools/.
// No tool deletes anything, so none is marked destructive.

import { z } from "zod/v4";

export interface ToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: false;
  idempotentHint: boolean;
  openWorldHint: false;
}

/** For tools that change things and may be repeated safely. */
const idempotentWrite: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** For tools that add something each time they're called. */
const additiveWrite: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
/** For tools that only read. */
const readOnly: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const cardNumber = z.number().int().positive();
export const cardTypes = ["story", "task", "bug"] as const;
export const cardPriorities = ["urgent", "high", "medium", "low"] as const;
/** A date (2026-12-20, the whole day in the user's time zone) or a date and time (2026-12-20T09:00:00Z). */
export const isoDateOrDateTime = z.union([z.iso.date(), z.iso.datetime({ offset: true, local: true })], {
  error: "Expected an ISO 8601 date such as 2026-12-20 or a date and time such as 2026-12-20T09:00:00Z",
});
/** The version from the agent's latest read of the card; a change to a card that changed since is refused. */
export const version = z.string().describe("The card's version, from your latest kanri_get_card of it.");
/** Most characters in a card or subtask name. */
export const maxNameLength = 500;
export const subtaskName = z
  .string()
  .trim()
  .min(1, { error: "A subtask name can't be empty" })
  .max(maxNameLength, { error: `A subtask name can be at most ${maxNameLength} characters` });
/** Longest description, in Markdown characters. */
export const maxDescriptionLength = 50_000;
export const descriptionMarkdown = z
  .string()
  .max(maxDescriptionLength, { error: "Descriptions are limited to 50,000 characters" });
/** Most cards one search page returns. */
export const maxSearchPage = 50;

export const catalogue = {
  kanri_list_boards: {
    title: "List boards",
    description:
      "Lists every Kanri board with its ID, title, columns (ID, title, card count) and total card count. " +
      "Start here to find the board the user means. Dividers are not counted as cards.",
    input: z.strictObject({}),
    annotations: readOnly,
  },
  kanri_get_board: {
    title: "Get board",
    description:
      "Reads one board: its columns (ID, title), its tags (ID, name, colour) and a summary of every card in column order: " +
      "card number, name, card type, priority, due date, tag names and subtask progress. Descriptions are left out; " +
      "call kanri_get_card for a card in full. Dividers (cards named ---) are separators, not work: they have isDivider true and no number. " +
      "Boards of more than 300 cards are refused: use kanri_search_cards for those.",
    input: z.strictObject({ boardId: z.string().describe("The board's ID, from kanri_list_boards.") }),
    annotations: readOnly,
  },
  kanri_get_card: {
    title: "Get card",
    description:
      "Reads one card in full by its card number (the N in #N): name, card type, priority, due date, colour, " +
      "description as Markdown, subtasks and tags (with IDs), the board and column it is in, and its version. " +
      "Changes to a card need the version from the latest read.",
    input: z.strictObject({ cardNumber: cardNumber.describe("The card number, without the #: 142 for #142.") }),
    annotations: readOnly,
  },
  kanri_search_cards: {
    title: "Search cards",
    description:
      "Finds cards across all boards, in board, column and card order, as summaries with their board and column. " +
      "Every filter is optional and they combine. Dividers are never returned. " +
      `Returns at most ${maxSearchPage} cards a page; when more match, pass nextCursor back as cursor, with the same filters, for the next page.`,
    input: z.strictObject({
      text: z.string().min(1).optional().describe("Matches card names, descriptions and subtask names, ignoring case."),
      boardId: z.string().optional().describe("Only cards on this board, by ID from kanri_list_boards."),
      columnId: z.string().optional().describe("Only cards in this column, by ID from kanri_list_boards or kanri_get_board."),
      tag: z.string().min(1).optional().describe("Only cards with this tag: a tag ID, or a tag name (ignoring case) on any board."),
      cardType: z.enum(cardTypes).optional(),
      priority: z.enum(cardPriorities).optional(),
      dueFrom: isoDateOrDateTime.optional().describe("Only cards due at or after this. A date alone means the start of that day."),
      dueTo: isoDateOrDateTime.optional().describe("Only cards due at or before this. A date alone means the end of that day."),
      limit: z.number().int().min(1).max(maxSearchPage).optional().describe(`Cards per page, at most ${maxSearchPage} (the default).`),
      cursor: z.string().optional().describe("The nextCursor of the previous page."),
    }),
    annotations: readOnly,
  },
  kanri_set_description: {
    title: "Set card description",
    description:
      "Changes a card's description, written in Markdown: paragraphs, headings, bold, italic, strikethrough, inline code, " +
      "code blocks, bullet and numbered lists, blockquotes, horizontal rules and line breaks. Links and images become text, " +
      "with their address in brackets, and tables stay as plain text. Mode replace rewrites the whole description; " +
      "mode append adds the Markdown as new paragraphs at the end, leaving what is there alone, so use it for notes. " +
      "Needs the card's version from your latest kanri_get_card, and returns the new version and the previous description.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      mode: z.enum(["replace", "append"]).describe("replace rewrites the description; append adds to its end."),
      markdown: descriptionMarkdown.describe("The description, or the text to append, as Markdown. At most 50,000 characters."),
    }),
    annotations: additiveWrite,
  },
  kanri_add_subtask: {
    title: "Add subtask",
    description:
      "Adds an unfinished subtask (a checklist entry) at the end of a card's subtasks, to break the work down. " +
      "Returns the new subtask with its ID and the card's new version.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      name: subtaskName.describe(`The subtask's name, 1 to ${maxNameLength} characters.`),
    }),
    annotations: additiveWrite,
  },
  kanri_update_subtask: {
    title: "Update subtask",
    description:
      "Renames a subtask and/or ticks or unticks it, to record progress. Address the subtask by the ID kanri_get_card returns. " +
      "Pass name, finished or both. Returns the subtask as it is now, the card's new version and the previous value of each field changed. " +
      "Subtasks can't be deleted.",
    input: z
      .strictObject({
        cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
        version,
        subtaskId: z.string().describe("The subtask's ID, from kanri_get_card."),
        name: subtaskName.optional().describe(`The new name, 1 to ${maxNameLength} characters.`),
        finished: z.boolean().optional().describe("true to tick the subtask, false to untick it."),
      })
      .refine((input) => input.name !== undefined || input.finished !== undefined, {
        error: "Pass name or finished (or both) to change the subtask",
      }),
    annotations: idempotentWrite,
  },
  kanri_tag_card: {
    title: "Tag card",
    description:
      "Applies one of the board's existing tags to a card, by the tag ID kanri_get_board returns. Agents can't create tags: " +
      "if no suitable tag exists, ask the user. Returns the card's tags, its new version and its previous tags.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      tagId: z.string().describe("The tag's ID, from kanri_get_board or kanri_get_card."),
    }),
    annotations: idempotentWrite,
  },
  kanri_untag_card: {
    title: "Untag card",
    description:
      "Removes a tag from a card, by tag ID. The tag stays on the board for other cards. " +
      "Returns the card's tags, its new version and its previous tags.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      tagId: z.string().describe("The tag's ID, from kanri_get_board or kanri_get_card."),
    }),
    annotations: idempotentWrite,
  },
} satisfies Record<string, { title: string; description: string; input: z.ZodType; annotations: ToolAnnotations }>;

export type ToolName = keyof typeof catalogue;
export type ToolInput<N extends ToolName> = z.output<(typeof catalogue)[N]["input"]>;

export const isToolName = (name: string): name is ToolName => Object.hasOwn(catalogue, name);

/** The catalogue as an MCP tools/list result, in a fixed order. */
export const listTools = () =>
  Object.entries(catalogue).map(([name, tool]) => {
    const { $schema: _, ...inputSchema } = z.toJSONSchema(tool.input, { io: "input" });
    return {
      name,
      title: tool.title,
      description: tool.description,
      inputSchema: inputSchema as { type: "object"; [key: string]: unknown },
      annotations: tool.annotations,
    };
  });
