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

// Test harness for the agent request handler. Each call gets a fresh Pinia
// and a real boards store, so tests drive the handler only through requests.

import { createPinia, setActivePinia } from "pinia";
import { expect } from "vitest";
import type { Board } from "@/types/kanban-types";
import { useBoardsStore } from "@/stores/boards";
import { createAgentHandler, type AgentHandlerOptions } from "./handler";
import type { ToolName } from "./catalogue";
import type { ToolResult } from "./protocol";
import type { ToolOutput } from "./tools";

/** `agent` is the MCP client name every request carries, as the helper sends it. */
export const agentTest = ({ agent, ...options }: AgentHandlerOptions & { agent?: string } = {}) => {
  setActivePinia(createPinia());
  const boards = useBoardsStore();
  const handle = createAgentHandler(options);

  /** Sends one tool request, as the relay does, and returns the raw tool result. */
  const call = (tool: string, args: unknown = {}): Promise<ToolResult> => handle({ tool, arguments: args, agent });

  /** Sends a request that must succeed, and returns its structured content. */
  call.ok = async <N extends ToolName>(tool: N, args: unknown = {}): Promise<ToolOutput<N>> => {
    const result = await call(tool, args);
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    // The JSON text copy must say the same as the structured content
    expect(JSON.parse(result.content[0]!.text)).toEqual(result.structuredContent);
    return result.structuredContent as ToolOutput<N>;
  };

  /** Sends a request that must fail as a tool error, and returns the error text. */
  call.error = async (tool: string, args: unknown = {}) => {
    const result = await call(tool, args);
    expect(result.isError).toBe(true);
    return result.content[0]!.text;
  };

  /** Puts boards in the store as if Kanri had just loaded them from disk. */
  const loadBoards = (data: Board[]) => {
    boards.boards = data;
    boards.initialized = true;
  };

  return { boards, call, loadBoards };
};
