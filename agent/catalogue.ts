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

/** For tools that only read. */
const readOnly: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** For tools that add something new: calling one twice adds it twice. */
const creates: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

export const cardNumber = z.number().int().positive();
export const cardTypes = ["story", "task", "bug"] as const;
export const cardPriorities = ["urgent", "high", "medium", "low"] as const;
/** A date (2026-12-20, the whole day in the user's time zone) or a date and time (2026-12-20T09:00:00Z). */
export const isoDateOrDateTime = z.union([z.iso.date(), z.iso.datetime({ offset: true, local: true })], {
  error: "Expected an ISO 8601 date such as 2026-12-20 or a date and time such as 2026-12-20T09:00:00Z",
});
/** The name a divider has; no card may be given it. */
export const dividerName = "---";
/** Most characters in a card name, board title or column title. */
export const maxNameLength = 500;
/** Most characters in a description, as Markdown. */
export const maxDescriptionLength = 50_000;

/** A name or title: trimmed, then 1 to 500 characters. */
const trimmedName = (what: string) =>
  z
    .string()
    .trim()
    .min(1, `${what} must not be empty`)
    .max(maxNameLength, `${what} must be at most ${maxNameLength} characters`);

export const cardName = trimmedName("Card name").refine((name) => name !== dividerName, {
  error: `A card cannot be named "${dividerName}": that name makes a divider`,
});
export const descriptionMarkdown = z
  .string()
  .max(maxDescriptionLength, `Description must be at most ${maxDescriptionLength} characters of Markdown`);
/** A card colour as a hex code. */
export const cardColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Colour must be a hex code such as #2563eb")
  .describe("A hex colour code such as #2563eb.");
export const version = z.string().describe("The card's version, from the latest kanri_get_card or change response.");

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
  kanri_create_board: {
    title: "Create board",
    description:
      "Creates a new, empty board and returns its ID and columns (ID, title). " +
      "Without columns it gets Backlog, Todo, Work in progress and Done. It never adds example cards.",
    input: z.strictObject({
      title: trimmedName("Board title"),
      columns: z
        .array(trimmedName("Column title"))
        .min(1, "Give at least one column title, or leave columns out for the defaults")
        .optional()
        .describe("Column titles, left to right. Defaults to Backlog, Todo, Work in progress, Done."),
    }),
    annotations: creates,
  },
  kanri_create_card: {
    title: "Create card",
    description:
      "Adds a new card at the end of a column and returns its card number (the N in #N), the card as kanri_get_card shows it, and its version. " +
      `Names are trimmed and must be 1 to ${maxNameLength} characters; "${dividerName}" is reserved for dividers. ` +
      "Tags and subtasks are added afterwards with their own tools.",
    input: z.strictObject({
      boardId: z.string().describe("The board's ID, from kanri_list_boards."),
      columnId: z.string().describe("The column's ID on that board, from kanri_list_boards or kanri_get_board."),
      name: cardName,
      cardType: z.enum(cardTypes).optional(),
      priority: z.enum(cardPriorities).optional(),
      dueDate: isoDateOrDateTime.optional().describe("When the card is due. A date alone means that day in the user's time zone."),
      color: cardColor.optional(),
      description: descriptionMarkdown.optional().describe(`The description in Markdown, at most ${maxDescriptionLength} characters.`),
    }),
    annotations: creates,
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
