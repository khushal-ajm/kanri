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

// The helper program's MCP server: it lists tools from the shared catalogue,
// so agents see them even while Kanri is closed, and forwards every call to
// Kanri unchanged. It holds no board logic.

import { ProtocolError, ProtocolErrorCode, Server } from "@modelcontextprotocol/server";
import { isToolName, listTools, serverInstructions } from "../../agent/catalogue";
import { callKanri } from "./kanri-socket";
import { stayConnected } from "./presence";
import { resolveOffMarkerPath, resolveSocketPath } from "./socket-path";

export interface HelperOptions {
  env?: Record<string, string | undefined>;
  platform?: NodeJS.Platform;
  /** How often to retry the connection that shows the agent as connected in Kanri. */
  reconnectMs?: number;
  /** How long to wait for Kanri to answer a tool call. */
  replyTimeoutMs?: number;
}

export const createHelperServer = ({
  env = process.env,
  platform = process.platform,
  reconnectMs = 2000,
  replyTimeoutMs,
}: HelperOptions = {}) => {
  const socketPath = resolveSocketPath(env, platform);
  const markerPath = resolveOffMarkerPath(socketPath, env, platform);
  const server = new Server({ name: "kanri", version: "0.1.0" }, { capabilities: { tools: {} }, instructions: serverInstructions });

  server.setRequestHandler("tools/list", () => ({ tools: listTools() }));
  server.setRequestHandler("tools/call", async (request) => {
    const { name, arguments: args = {} } = request.params;
    if (!isToolName(name)) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Unknown tool: ${name}`);
    // The client's own name, such as claude-code, so Kanri can name the author of a comment
    const agent = server.getClientVersion()?.name;
    return callKanri(socketPath, name, args, { agent, replyTimeoutMs, markerPath });
  });

  // Shown as connected in Kanri's Settings from when the agent connects until it goes away
  let disconnect: (() => void) | undefined;
  server.oninitialized = () => {
    disconnect ??= stayConnected(socketPath, reconnectMs);
  };
  server.onclose = () => disconnect?.();

  return server;
};
