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
import { dirname, join } from "node:path";
import { join as win32Join } from "node:path/win32";

/** Kanri's Tauri identifier, which names its app data folder. */
const identifier = "tech.trobonox.kanri";

const windowsAppDataDir = (env: Record<string, string | undefined>): string => {
  const roaming = env.APPDATA || win32Join(env.USERPROFILE || homedir(), "AppData", "Roaming");
  return win32Join(roaming, identifier);
};

/** Kanri's app data folder. On macOS and Linux a custom socket sits in it, as Kanri's own does. */
export const resolveDataDir = (env: Record<string, string | undefined>, platform: NodeJS.Platform): string => {
  if (platform === "win32") return windowsAppDataDir(env);
  if (env.KANRI_SOCKET) return dirname(env.KANRI_SOCKET);
  const home = env.HOME || homedir();
  const parent = platform === "darwin" ? join(home, "Library", "Application Support") : env.XDG_DATA_HOME || join(home, ".local", "share");
  return join(parent, identifier);
};

export const resolveSocketPath = (env: Record<string, string | undefined>, platform: NodeJS.Platform): string => {
  if (env.KANRI_SOCKET) return env.KANRI_SOCKET;
  if (platform === "win32") return "\\\\.\\pipe\\tech.trobonox.kanri.agent";
  return join(resolveDataDir(env, platform), "agent.sock");
};

export const resolveOffMarkerPath = (
  endpoint: string,
  env: Record<string, string | undefined>,
  platform: NodeJS.Platform,
): string => {
  if (platform !== "win32") return `${endpoint}.off`;
  const marker = endpoint.endsWith(".agent-dev") ? "agent-dev.off" : "agent.off";
  return win32Join(windowsAppDataDir(env), marker);
};
