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

import { describe, expect, it } from "vitest";
import { settingsHelperPath } from "./agentHelperPath";

describe("settingsHelperPath", () => {
  it("uses the source helper path in development", async () => {
    await expect(
      settingsHelperPath({
        isDev: true,
        sourcePath: "/repo/agent-helper/dist/kanri-agent.js",
        resolveInstalled: async () => "/installed/kanri-agent.js",
      }),
    ).resolves.toBe("/repo/agent-helper/dist/kanri-agent.js");
  });

  it("uses the bundled helper path in an installed build", async () => {
    await expect(
      settingsHelperPath({
        isDev: false,
        sourcePath: "/repo/agent-helper/dist/kanri-agent.js",
        resolveInstalled: async () => "/installed/kanri-agent.js",
      }),
    ).resolves.toBe("/installed/kanri-agent.js");
  });
});