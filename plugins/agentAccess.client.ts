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

// Connects the agent request handler to Kanri's socket relay
// (src-tauri/src/agent_relay.rs): requests arrive as Tauri events and replies
// go back the same way. Also tells the relay whether agent access is on, so
// it only keeps a socket open while it is, and hears from it whether an agent
// is connected.

import { emit, listen } from "@tauri-apps/api/event";
import { createAgentHandler } from "@/agent/handler";
import { agentEvents, type SocketRequest } from "@/agent/protocol";

export default defineNuxtPlugin(() => {
  if (!supportsAgentAccess()) return;

  const settings = useSettingsStore();
  const handle = createAgentHandler({ accessEnabled: () => settings.agentAccessEnabled });

  listen<SocketRequest>(agentEvents.request, async ({ payload }) => {
    const result = await handle(payload);
    await emit(agentEvents.reply, { id: payload.id, result });
  }).catch((error) => console.error("Could not listen for agent requests:", error));

  const connected = useAgentConnection();
  listen<{ connected: boolean }>(agentEvents.status, ({ payload }) => {
    connected.value = payload.connected;
  }).catch((error) => console.error("Could not listen for agent connections:", error));

  const sendAccess = (enabled: boolean) => {
    emit(agentEvents.access, { enabled }).catch((error) => console.error("Could not switch agent access:", error));
  };
  // Sent once the saved setting is known, even when it is off, so the relay can tell agents that access is off
  settings.$onAction(({ name, after }) => {
    if (name === "loadSettings") after(() => sendAccess(settings.agentAccessEnabled));
  });
  watch(() => settings.agentAccessEnabled, sendAccess);
});
