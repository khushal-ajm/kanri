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

import type { Locator } from "@playwright/test";
import { contrastRatio } from "../../utils/contrast";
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

const toHex = (rgb: string) =>
  "#" + rgb.match(/\d+/g)!.slice(0, 3).map((channel) => Number(channel).toString(16).padStart(2, "0")).join("");

const colour = async (locator: Locator, property: string) =>
  toHex(await locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property));

const expectSwitchVisible = async (offSwitch: Locator, background: string) => {
  const track = await colour(offSwitch, "background-color");
  const thumb = await colour(offSwitch.locator("span"), "background-color");
  expect(contrastRatio(track, background)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(thumb, track)).toBeGreaterThanOrEqual(3);
};

for (const activeTheme of ["light", "dark", "catppuccin"]) {
  test.describe(`in the ${activeTheme} theme`, () => {
    const saved = sampleData();
    const [launch] = saved.boards as { columns: { cards: { tasks: object[] }[] }[] }[];
    Object.assign(launch!.columns[0]!.cards[0]!, {
      tasks: [{ id: "t1", name: "Check totals", finished: false }],
      dueDate: "2030-01-15T09:00:00.000Z",
    });
    test.use({ saved: { ...saved, activeTheme } });

    test("switches that are off are visible in settings", async ({ page }) => {
      await page.goto("/settings");
      const offSwitches = page.getByRole("switch", { checked: false });
      await expect(offSwitches.first()).toBeVisible();
      const background = await colour(page.locator(".setting-group").first(), "background-color");
      for (const offSwitch of await offSwitches.all()) await expectSwitchVisible(offSwitch, background);
    });

    test("the calendar uses the theme's colours", async ({ page }) => {
      await page.goto("/kanban/launch");
      await page.getByText("Write pricing page copy").click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: /^Due date/ }).click();
      const calendar = dialog.locator(".vc-container");
      expect(await colour(calendar, "background-color")).toBe(await colour(dialog, "background-color"));
      const selected = dialog.locator(".vc-highlight-bg-solid");
      const accent = page.getByRole("navigation").getByRole("button", { name: "New board" });
      expect(await colour(selected, "background-color")).toBe(await colour(accent, "background-color"));
    });

    test("empty checkboxes are visible in the card editor", async ({ page }) => {
      await page.goto("/kanban/launch");
      await page.getByText("Write pricing page copy").click();
      const dialog = page.getByRole("dialog");
      for (const [label, behind] of [
        ["Check totals", dialog],
        ["Mark as complete", dialog.locator("aside")],
      ] as const) {
        const border = await colour(dialog.getByRole("checkbox", { name: label }), "border-top-color");
        expect(contrastRatio(border, await colour(behind, "background-color"))).toBeGreaterThanOrEqual(3);
      }
    });
  });
}
