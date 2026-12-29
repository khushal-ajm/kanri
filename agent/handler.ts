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

// The agent request handler: the one place that carries out agent tool calls.
// It validates input against the shared catalogue, runs the tool against the
// boards store and turns every failure into a tool error the agent can read.

import { watch } from "vue";
import { z } from "zod/v4";
import { useBoardsStore } from "@/stores/boards";
import { catalogue, isToolName, stagedInput } from "./catalogue";
import { messages, toolError, toolSuccess, type ToolResult } from "./protocol";
import { tools } from "./tools";
import { AgentError, type ToolImplementation } from "./tools/tool";

export interface AgentRequest {
  tool: string;
  arguments?: unknown;
  /** The agent's MCP client name, as the helper forwards it. */
  agent?: unknown;
}

/** Most characters kept of an agent's client name. */
const maxAgentNameLength = 100;

/** The client name as stored on what the agent writes, or undefined when it sent none. */
const agentNameOf = (agent: unknown) =>
  typeof agent === "string" && agent.trim() ? agent.trim().slice(0, maxAgentNameLength) : undefined;

export interface AgentHandlerOptions {
  /** How long a request waits for the boards to load before giving up. */
  loadTimeoutMs?: number;
  /** Whether the user has switched agent access on. Checked after loading, when settings are known. */
  accessEnabled?: () => boolean;
}

export const createAgentHandler = ({ loadTimeoutMs = 5000, accessEnabled = () => true }: AgentHandlerOptions = {}) => {
  const boards = useBoardsStore();

  /** Resolves once the boards have loaded or failed to, or after the timeout. */
  const settled = () =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        stop();
        resolve();
      };
      const timer = setTimeout(done, loadTimeoutMs);
      const stop = watch(() => boards.initialized || boards.loadFailed, (ready) => ready && done());
    });

  return async (request: AgentRequest): Promise<ToolResult> => {
    try {
      if (!boards.initialized && !boards.loadFailed) await settled();
      // Saving after a failed load would write an empty board list over the user's data
      if (boards.loadFailed) return toolError(messages.loadFailed);
      if (!boards.initialized) return toolError(messages.stillLoading);
      if (!accessEnabled()) return toolError(messages.accessOff);

      if (!isToolName(request.tool)) {
        return toolError(`Unknown tool "${request.tool}". Kanri's tools are: ${Object.keys(catalogue).join(", ")}.`);
      }
      const { tool } = request;
      const schema = Object.hasOwn(stagedInput, tool) ? stagedInput[tool as keyof typeof stagedInput] : catalogue[tool].input;
      const parsed = schema.safeParse(request.arguments ?? {});
      if (!parsed.success) return toolError(`Invalid input: ${z.prettifyError(parsed.error)}`);

      const run = tools[request.tool] as ToolImplementation<typeof request.tool>;
      return toolSuccess(await run(parsed.data as Parameters<typeof run>[0], { boards, agentName: agentNameOf(request.agent) }));
    } catch (error) {
      if (error instanceof AgentError) return toolError(error.message);
      console.error("Agent request failed:", error);
      return toolError(`Kanri hit an unexpected error: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
};

