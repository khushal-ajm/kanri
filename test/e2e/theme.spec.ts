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

import { expect, sampleData, test } from "./fixtures";

const oldLightPalette = {
  accent: "#1d4ed8", accentDarker: "#1e40af", bgPrimary: "#ffffff",
  elevation1: "#ededed", elevation2: "#dadbdc", elevation3: "#c7c7c7",
  text: "#1e293b", textButtons: "#f1f5f9",
  textD1: "#334155", textD2: "#475569", textD3: "#64748b", textD4: "#94a3b8",
};

test.describe("with a palette saved by version 0.8.2", () => {
  test.use({
    saved: { ...sampleData(), activeTheme: "light", colors: oldLightPalette },
  });

  test("the new light theme is used, and cards are readable after a reload", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(page.locator(".kanban-card").first()).toBeVisible();
    await page.reload();
    await expect(page.locator(".default-layout")).toHaveCSS("background-color", "rgb(247, 247, 249)");
    await expect(page.locator(".kanban-card").first()).toHaveCSS("color", "rgb(27, 27, 35)");
  });
});

test.describe("with a theme name but no saved palette", () => {
  test.use({ saved: { ...sampleData(), activeTheme: "light" } });

  test("card text matches the theme", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(page.locator(".kanban-card").first()).toHaveCSS("color", "rgb(27, 27, 35)");
  });
});
