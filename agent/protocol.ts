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

// What travels between the helper program, Kanri's socket relay and the
// agent request handler. The relay (src-tauri/src/agent_relay.rs) repeats the
// event names and the reply shape, so change them there too.

/** One line on the socket, from the helper to Kanri. */
export interface SocketRequest {
  id: string;
  tool: string;
  arguments: unknown;
  /** The agent's MCP client name, from its `clientInfo`, such as `claude-code`. */
  agent?: string;
}

/** One line on the socket, from Kanri to the helper: a tool result, or an error the relay hit. */
export type SocketReply = { id: string; result: ToolResult } | { id: string | null; error: string };

/** An MCP tool result. Business errors are results with `isError`, never protocol errors. */
export interface ToolResult {
  [key: string]: unknown;
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

/** Tauri events between the relay and the webview. */
export const agentEvents = {
  /** Relay → webview: `{ id, tool, arguments }`. */
  request: "agent://request",
  /** Webview → relay: `{ id, result }`. */
  reply: "agent://reply",
  /** Webview → relay: `{ enabled }`, sent whenever the agent access setting is known or changes. */
  access: "agent://access",
  /** Relay → webview: `{ connected }`, whether any helper is connected, sent when that changes and after each `access` event. */
  status: "agent://status",
} as const;

export const messages = {
  notRunning: "Kanri isn't running. Open Kanri and retry.",
  accessOff: "Agent access is turned off in Kanri's Settings.",
  stillLoading: "Kanri is still loading, retry shortly.",
  // Keep in step with the relay's own timeout error in src-tauri/src/agent_relay.rs
  timedOut:
    "Kanri didn't answer in time. The change may still have been applied: call kanri_get_card to check before retrying.",
  loadFailed:
    "Kanri failed to load your boards, so it refuses agent requests to keep your data safe. Ask the user to restart Kanri.",
} as const;

export const toolError = (text: string): ToolResult => ({ content: [{ type: "text", text }], isError: true });

export const toolSuccess = (structuredContent: Record<string, unknown>): ToolResult => ({
  content: [{ type: "text", text: JSON.stringify(structuredContent) }],
  structuredContent,
});
