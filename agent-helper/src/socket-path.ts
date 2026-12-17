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

import { homedir } from "node:os";
import { join } from "node:path";

/** Kanri's Tauri identifier, which names its app data folder. */
const identifier = "tech.trobonox.kanri";

/**
 * Where to reach Kanri: `KANRI_SOCKET` if set, otherwise the installed app's
 * socket in its app data folder (development builds use `agent-dev.sock`).
 */
export const resolveSocketPath = (env: Record<string, string | undefined>, platform: NodeJS.Platform): string => {
  if (env.KANRI_SOCKET) return env.KANRI_SOCKET;

  const home = env.HOME || homedir();
  // Tauri's app data folder: ~/Library/Application Support on macOS, the XDG data folder on Linux
  const dataDir =
    platform === "darwin"
      ? join(home, "Library", "Application Support")
      : env.XDG_DATA_HOME || join(home, ".local", "share");
  return join(dataDir, identifier, "agent.sock");
};
