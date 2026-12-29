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

import type { useBoardsStore } from "@/stores/boards";
import type { HandlerInput, ToolName } from "../catalogue";

/** The boards store, as agent code reaches it. */
export type Boards = ReturnType<typeof useBoardsStore>;

export interface ToolContext {
  boards: Boards;
  /** The calling agent's MCP client name, when it sent one. */
  agentName?: string;
}

/**
 * Carries out one tool. Gets input already validated against the catalogue
 * schema and returns the structured content of the reply. Throw an
 * `AgentError` for anything the agent can correct.
 */
export type ToolImplementation<N extends ToolName> = (
  input: HandlerInput<N>,
  context: ToolContext,
) => Record<string, unknown> | Promise<Record<string, unknown>>;

/** A failure the agent should read: becomes an MCP tool error with this message. */
export class AgentError extends Error {}
