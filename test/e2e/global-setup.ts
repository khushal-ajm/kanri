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

import { chromium, type FullConfig, type Page } from "@playwright/test";

/** Opens a page, again if one of Vite's reloads interrupts it. */
const visit = async (page: Page, url: string, attempts = 3): Promise<void> => {
  try {
    await page.goto(url);
  } catch (error) {
    if (attempts <= 1 || !String(error).includes("interrupted by another navigation")) throw error;
    await visit(page, url, attempts - 1);
  }
};

/** Visits each page once. Vite reloads pages the first time it sees their packages. */
export default async function globalSetup(config: FullConfig) {
  const { baseURL } = config.projects[0]!.use;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const path of ["/", "/kanban/warmup", "/settings", "/import", "/"]) {
    await visit(page, `${baseURL}${path}`);
    await page.waitForTimeout(2500);
  }
  await browser.close();
}
