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

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createConnection } from "node:net";
import { messages, toolError, type SocketReply, type SocketRequest, type ToolResult } from "../../agent/protocol";

/** Longer than the relay's own timeout, so the relay normally answers first. */
const defaultReplyTimeoutMs = 20_000;

/** Socket errors that mean nothing is listening: Kanri is closed, or agent access is off. */
const notListening = new Set(["ENOENT", "ECONNREFUSED", "ENOTSOCK"]);

/**
 * Sends one tool call to Kanri over a fresh connection, as one line of JSON,
 * and waits for the reply line. Never throws: every failure becomes a tool error.
 */
export const callKanri = (
  socketPath: string,
  tool: string,
  args: unknown,
  {
    agent,
    replyTimeoutMs = defaultReplyTimeoutMs,
    markerPath,
  }: { agent?: string; replyTimeoutMs?: number; markerPath?: string } = {},
): Promise<ToolResult> =>
  new Promise((resolve) => {
    const id = randomUUID();
    const socket = createConnection(socketPath);
    let buffer = "";
    let settled = false;

    const finish = (result: ToolResult) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(replyTimeoutMs, () => finish(toolError(messages.timedOut)));
    socket.on("connect", () => socket.write(JSON.stringify({ id, tool, arguments: args, agent } satisfies SocketRequest) + "\n"));
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const newline = buffer.indexOf("\n");
      if (newline === -1) return;
      finish(toResult(buffer.slice(0, newline)));
    });
    socket.on("error", (error: NodeJS.ErrnoException) => {
      if (!notListening.has(error.code ?? "")) return finish(toolError(`Couldn't reach Kanri: ${error.message}`));
      const offMarker = markerPath ?? `${socketPath}.off`;
      finish(toolError(accessSwitchedOff(offMarker) ? messages.accessOff : messages.notRunning));
    });
    socket.on("close", () => finish(toolError("Kanri closed the connection before answering. Retry shortly.")));
  });

/**
 * Whether a running Kanri has agent access switched off. While it is off, the
 * relay leaves an off marker holding Kanri's process ID; the ID tells a live
 * marker from one a crashed Kanri left behind. On Unix the marker is
 * `<socket>.off`. On Windows it is `agent.off` or `agent-dev.off` in the app
 * data folder.
 */
const accessSwitchedOff = (markerPath: string): boolean => {
  let pid: number;
  try {
    pid = Number.parseInt(readFileSync(markerPath, "utf8"), 10);
  } catch {
    return false;
  }
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    // Gone, or (EPERM) another user's process that reused the ID: not this user's Kanri
    return false;
  }
};

const toResult = (line: string): ToolResult => {
  let reply: SocketReply;
  try {
    reply = JSON.parse(line);
  } catch {
    return toolError("Kanri sent a reply the helper couldn't read. Kanri and the helper may be different versions.");
  }
  if ("error" in reply) return toolError(reply.error);
  return reply.result;
};
