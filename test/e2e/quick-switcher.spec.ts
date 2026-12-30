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
import { expect, savedData, test } from "./fixtures";

// The stand-in for Tauri reports macOS
const shortcut = "Meta+k";
const switcher = (page: Page) => page.getByRole("dialog", { name: "Quick switcher" });
const options = (page: Page) => switcher(page).getByRole("option").allTextContents();
const openWith = async (page: Page, text = "") => {
  await page.keyboard.press(shortcut);
  await expect(switcher(page).getByRole("combobox")).toBeFocused();
  if (text) await page.keyboard.type(text);
};
const ready = (page: Page) => expect(page.getByRole("navigation")).toBeVisible();

test("boards and actions are offered before typing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: "Search" }).click();
  await expect
    .poll(async () => (await options(page)).map((text) => text.trim()))
    .toEqual([
      "Product Launch", "Reading List", "Home Renovation",
      "New board", "Home", "My journey", "Settings", "Import and export", "Help and shortcuts", "Collapse sidebar",
    ]);
  await page.keyboard.press("Escape");
  await expect(switcher(page)).toHaveCount(0);
});

test("a board opens with the arrow keys and Enter", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await openWith(page, "re");
  await expect(switcher(page).getByRole("option").first()).toContainText("Reading List");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/kanban\/home$/);
  await expect(switcher(page)).toHaveCount(0);
});

for (const start of ["/kanban/reading", "/kanban/launch"]) {
  test(`a card opens from ${start}`, async ({ page }) => {
    await page.goto(start);
    await ready(page);
    // Twice, because the second time the address was already used and cleared
    for (let i = 0; i < 2; i++) {
      await openWith(page, "offline");
      await expect(switcher(page).getByRole("option")).toContainText("Product Launch");
      await page.keyboard.press("Enter");
      const editor = page.getByRole("dialog", { name: "Edit card" });
      await expect(editor.getByRole("textbox", { name: "Card name" })).toHaveValue("Explore offline sync");
      await expect(page).toHaveURL(/kanban\/launch$/);
      await expect(switcher(page)).toHaveCount(0);
      expect(await editor.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Escape");
      await expect(editor).toHaveCount(0);
    }
  });
}

test("an unknown card in the address is ignored", async ({ page }) => {
  await page.goto("/kanban/launch?card=nope");
  await expect(page.getByRole("heading", { name: "Product Launch" })).toBeVisible();
  await expect(page).toHaveURL(/kanban\/launch$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the actions of a board are only offered on a board", async ({ page }) => {
  await page.goto("/kanban/launch");
  await ready(page);
  await openWith(page);
  const actions = switcher(page).getByRole("group", { name: "Actions" });
  await expect(actions.getByRole("option").first()).toHaveText("Add column");
  await page.keyboard.type("add col");
  await page.keyboard.press("Enter");
  await expect(page.locator(".kanban-column")).toHaveCount(3);

  await openWith(page, "unpin");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await savedData(page)).pins).toEqual([]);

  await openWith(page, "rename");
  await page.keyboard.press("Enter");
  const rename = page.getByRole("dialog", { name: "Rename board" });
  await expect(rename.getByRole("textbox")).toBeFocused();
  await expect(rename.getByRole("textbox")).toHaveValue("Product Launch");
  await page.keyboard.press("Escape");

  await openWith(page, "settings");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/settings/);
  await openWith(page, "add col");
  await expect(switcher(page)).toContainText("Nothing matches “add col”.");
});

test("a new board can be created from the keyboard", async ({ page }) => {
  await page.goto("/settings");
  await ready(page);
  await openWith(page, "new b");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Board name")).toBeFocused();
});

test("it opens while typing and keeps the unfinished card", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("region", { name: "Backlog" }).getByRole("button", { name: "Add card", exact: true }).click();
  await page.keyboard.type("Half writ");
  await openWith(page);
  await page.keyboard.press("Escape");
  await expect(switcher(page)).toHaveCount(0);
  const box = page.getByPlaceholder("Enter a card name...");
  await expect(box).toHaveValue("Half writ");
  await expect(box).toBeFocused();
});

test("it does not open over another dialog, and the shortcut closes it", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Fix import crash" }).getByText("Fix import crash").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press(shortcut);
  await expect(switcher(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await openWith(page);
  await page.keyboard.press(shortcut);
  await expect(switcher(page)).toHaveCount(0);
});
