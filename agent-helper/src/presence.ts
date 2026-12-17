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

// Keeps one idle connection open to Kanri's socket for as long as the agent is
// connected, so Kanri's Settings can show that an agent is connected. Tool calls
// don't use it: each still goes over its own connection.

import { createConnection, type Socket } from "node:net";

/** Connects to `socketPath` and stays connected, retrying every `reconnectMs`. Returns a function that stops it. */
export const stayConnected = (socketPath: string, reconnectMs: number): (() => void) => {
  let stopped = false;
  let socket: Socket | undefined;
  let retry: NodeJS.Timeout | undefined;

  const connect = () => {
    if (stopped) return;
    socket = createConnection(socketPath);
    // Never what keeps the helper alive: it exits when its agent goes away
    socket.unref();
    // Kanri never writes to this connection; reading keeps the close event coming
    socket.resume();
    socket.on("error", () => {});
    socket.on("close", () => {
      if (stopped) return;
      retry = setTimeout(connect, reconnectMs);
      retry.unref();
    });
  };
  connect();

  return () => {
    stopped = true;
    clearTimeout(retry);
    socket?.destroy();
  };
};
