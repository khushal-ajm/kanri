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

import type { Page } from "@playwright/test";
import { expect, sampleData, savedData, test } from "./fixtures";

const background = (page: Page) => page.locator(".default-layout").evaluate((el) => getComputedStyle(el).backgroundColor);

test("themes change at once and are kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/settings");
  await page.getByText("Catppuccin").click();
  await expect.poll(() => background(page)).toBe("rgb(30, 30, 46)");
  await page.getByText("Automatic").click();
  await expect.poll(() => background(page)).toBe("rgb(247, 247, 249)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).toBe("rgb(19, 19, 24)");

  await page.getByText("Light", { exact: true }).click();
  await expect.poll(async () => (await savedData(page)).activeTheme).toBe("light");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect.poll(() => background(page)).toBe("rgb(247, 247, 249)");
});

test("a custom theme starts from the current colours and can be changed", async ({ page }) => {
  await page.goto("/settings");
  await page.getByText("Custom", { exact: true }).click();
  await expect.poll(() => background(page)).toBe("rgb(19, 19, 24)");
  const code = page.locator('input[type="text"][aria-label="Primary background color"]');
  await code.fill("#10");
  await expect.poll(() => background(page)).toBe("rgb(19, 19, 24)");
  await code.fill("#102030");
  await expect.poll(() => background(page)).toBe("rgb(16, 32, 48)");
  await page.reload();
  await expect.poll(() => background(page)).toBe("rgb(16, 32, 48)");
});

test("every switch is saved", async ({ page }) => {
  await page.goto("/settings");
  const switches = {
    animationsEnabled: ["Animations", false],
    addToTopOfColumnButtonEnabled: ["Add cards at the top", true],
    displayColumnCardCountEnabled: ["Show the number of cards", false],
    defaultRelativeDueDatesEnabled: ["Show new due dates as a countdown", true],
    disableSpellcheck: ["Turn off spell checking", true],
    agentAccessEnabled: ["Agent access", true],
  } as const;
  for (const [name] of Object.values(switches)) await page.getByRole("switch", { name }).click();
  await page.getByRole("button", { name: "Increase zoom level" }).click();
  const expected = Object.fromEntries(Object.entries(switches).map(([key, [, value]]) => [key, value]));
  await expect.poll(() => savedData(page)).toMatchObject({ ...expected, columnZoomLevel: 1 });
});

test("agent access is off until switched on", async ({ page }) => {
  await page.goto("/settings");
  const agentAccess = page.getByRole("switch", { name: "Agent access" });
  await expect(agentAccess).toHaveAttribute("aria-checked", "false");
  await agentAccess.click();
  await page.reload();
  await expect(page.getByRole("switch", { name: "Agent access" })).toHaveAttribute("aria-checked", "true");
});

test("the language changes at once", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("combobox", { name: "Language" }).selectOption("de");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Einstellungen");
});

test("deleting all data asks first", async ({ page }) => {
  await page.goto("/settings");
  const open = page.getByRole("button", { name: "Delete", exact: true });
  await open.click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  expect((await savedData(page)).boards).toEqual(sampleData().boards);
  await open.click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete all data" }).click();
  // The app reloads itself, which can interrupt reading the data
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(async () => expect((await savedData(page)).boards ?? []).toEqual([])).toPass();
});

test("board tags can be renamed, recoloured and deleted", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
  await page.getByRole("button", { name: "Add tag" }).click();
  await page.keyboard.type("Urgent");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Board options" }).click();
  await page.getByRole("menuitem", { name: "Edit tags" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit board tags" });
  await dialog.getByRole("textbox", { name: "Tag name" }).fill("Important");
  await page.keyboard.press("Enter");
  await dialog.getByLabel("Color of Important").fill("#336699");
  type Saved = { columns: { cards: { tags: { text: string; color?: string }[] }[] }[] };
  const tags = async () => ((await savedData(page)).boards as Saved[])[0]!.columns[0]!.cards[0]!.tags;
  await expect.poll(tags).toMatchObject([{ text: "Important", color: "#336699" }]);
  await dialog.getByRole("button", { name: "Delete tag Important" }).click();
  await expect.poll(tags).toEqual([]);
  await expect(dialog).toContainText("This board has no tags yet");
});

test("help lists the shortcuts with the keys of this computer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: "Help and shortcuts" }).click();
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toHaveText(/Search boards, cards and actions\s*⌘\s*K/);
});

test("a pinned board can get another icon and be unpinned", async ({ page }) => {
  await page.goto("/");
  const pin = page.getByRole("navigation").getByRole("link", { name: "Product Launch" });
  await pin.click({ button: "right" });
  await page.getByPlaceholder("Search icons").fill("star");
  await page.getByRole("menuitem", { name: /star/i }).first().click();
  await expect.poll(async () => ((await savedData(page)).pins as { pinIcon?: string }[])[0]!.pinIcon).toMatch(/star/i);

  await pin.click({ button: "right" });
  await page.getByRole("tab", { name: "Custom" }).click();
  await page.getByLabel("Use a letter or an emoji").fill("🚀");
  await page.keyboard.press("Enter");
  // The sidebar has no roles while the menu is open
  await expect(page.locator('nav a[href$="/kanban/launch"]')).toContainText("🚀");
  await page.getByRole("menuitem", { name: "Unpin from sidebar" }).click();
  await expect.poll(async () => (await savedData(page)).pins).toEqual([]);
});
