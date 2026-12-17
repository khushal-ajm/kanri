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

export const cardNumber = z.number().int().positive();
export const cardTypes = ["story", "task", "bug"] as const;
export const cardPriorities = ["urgent", "high", "medium", "low"] as const;
/** A date (2026-12-20, the whole day in the user's time zone) or a date and time (2026-12-20T09:00:00Z). */
export const isoDateOrDateTime = z.union([z.iso.date(), z.iso.datetime({ offset: true, local: true })], {
  error: "Expected an ISO 8601 date such as 2026-12-20 or a date and time such as 2026-12-20T09:00:00Z",
});
/** A card name: trimmed, 1 to 500 characters, and not the divider name. */
export const cardName = z
  .string()
  .trim()
  .min(1, "Card names must be 1 to 500 characters long, not empty")
  .max(500, "Card names must be 1 to 500 characters long")
  .refine((name) => name !== "---", "A card can't be named --- : that name makes it a divider");
/** The version from the latest kanri_get_card, which a change must match. */
export const version = z.string().describe("The card's version from your latest kanri_get_card. A change is refused if the card changed since.");
/** A colour as #rrggbb. */
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Expected a colour as #rrggbb, such as #ff8800");

/** For tools that change things without deleting any. */
const writes: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };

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
  kanri_update_card: {
    title: "Update card",
    description:
      "Changes any of a card's name, card type, priority, due date, due-date-done flag and colour in one call; " +
      "fields left out stay as they are, and null clears a field. Needs the version from your latest kanri_get_card: " +
      "if the card changed since, nothing is written and you must read it again. " +
      "Replies once the change is saved, with the card's new version and the previous value of every field you set.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      name: cardName.optional(),
      cardType: z.enum(cardTypes).nullable().optional(),
      priority: z.enum(cardPriorities).nullable().optional(),
      dueDate: isoDateOrDateTime.nullable().optional().describe("A date alone means that day in the user's time zone."),
      isDueDateCompleted: z.boolean().optional().describe("Marks the due date as done."),
      color: hexColor.nullable().optional(),
    }),
    annotations: writes,
  },
  kanri_move_card: {
    title: "Move card",
    description:
      "Moves a card to a column on the same board, at the end or at a position (0 is the top). " +
      "Cards can't be moved to another board. Needs the version from your latest kanri_get_card; moving keeps the version. " +
      "Replies once the move is saved, with the previous column and position.",
    input: z.strictObject({
      cardNumber: cardNumber.describe("The card number, without the #: 142 for #142."),
      version,
      columnId: z.string().describe("A column on the card's board, by ID from kanri_get_board."),
      position: z.number().int().min(0).optional().describe("Where in the column, counting from 0 at the top, dividers included. Default: the end."),
    }),
    annotations: writes,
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
