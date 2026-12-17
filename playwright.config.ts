/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00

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

import { defineConfig, devices } from "@playwright/test";

// Set E2E_PORT to run several checkouts side by side; an existing server on the port is reused
const port = process.env.E2E_PORT ?? "3477";
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./test/e2e",
  globalSetup: "./test/e2e/global-setup.ts",
  // One dev server compiles every page, so parallel runs only slow it down
  workers: 1,
  timeout: 30_000,
  use: { baseURL: url, viewport: { width: 1400, height: 800 } },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 800 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1400, height: 800 } } },
  ],
  webServer: {
    command: `npx nuxt dev --port ${port} --host 127.0.0.1`,
    url,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
