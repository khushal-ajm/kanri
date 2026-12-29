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
// Kanri. It holds no board logic. Calls go on unchanged, except that attached
// files are checked and copied first, and named to Kanri by staging ID.

import { ProtocolError, ProtocolErrorCode, Server } from "@modelcontextprotocol/server";
import { z } from "zod/v4";
import type { AttachmentInput } from "../../agent/attachment-input";
import { catalogue, isToolName, listTools, serverInstructions, stagedInput } from "../../agent/catalogue";
import { messages, toolError } from "../../agent/protocol";
import { callKanri } from "./kanri-socket";
import { stayConnected } from "./presence";
import { resolveDataDir, resolveOffMarkerPath, resolveSocketPath } from "./socket-path";
import { projectFolder, stageAttachments, StagingError, temporaryFolders } from "./staging";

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
  // Where files may be attached from, settled once: see StagingOptions
  const project = projectFolder(env);
  const temporary = temporaryFolders(platform);
  const server = new Server({ name: "kanri", version: "0.1.0" }, { capabilities: { tools: {} }, instructions: serverInstructions });

  server.setRequestHandler("tools/list", () => ({ tools: listTools() }));
  server.setRequestHandler("tools/call", async (request) => {
    const { name, arguments: args = {} } = request.params;
    if (!isToolName(name)) throw new ProtocolError(ProtocolErrorCode.InvalidParams, `Unknown tool: ${name}`);
    // The client's own name, such as claude-code, so Kanri can name the author of a comment
    const agent = server.getClientVersion()?.name;
    const send = (input: unknown) => callKanri(socketPath, name, input, { agent, replyTimeoutMs, markerPath });
    if (!Object.hasOwn(stagedInput, name) || args.attachments === undefined) return send(args);

    // Checked here as well as in Kanri, so a wrong call copies nothing
    const parsed = catalogue[name].input.safeParse(args);
    if (!parsed.success) return toolError(`Invalid input: ${z.prettifyError(parsed.error)}`);
    const input = parsed.data as { attachments: AttachmentInput[] };
    try {
      const { attachments, discard } = await stageAttachments(input.attachments, {
        dataDir: resolveDataDir(env, platform),
        project,
        temporary,
      });
      const result = await send({ ...input, attachments });
      // Kanri has moved the files it took, so whatever is left is unwanted: it refused the call,
      // or already had the file. After a timeout it may still be taking them, and clears leftovers when it starts
      if (!(result.isError && result.content[0]?.text === messages.timedOut)) await discard();
      return result;
    } catch (error) {
      if (error instanceof StagingError) return toolError(error.message);
      throw error;
    }
  });

  // Shown as connected in Kanri's Settings from when the agent connects until it goes away
  let disconnect: (() => void) | undefined;
  server.oninitialized = () => {
    disconnect ??= stayConnected(socketPath, reconnectMs);
  };
  server.onclose = () => disconnect?.();

  return server;
};
