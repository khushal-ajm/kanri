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

import { expect, savedData, test } from "./fixtures";

test("dialogs keep focus inside, close on Escape and give focus back", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /^Help/ });
  // WebKit does not focus a button when it is clicked, so open it from the keyboard
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("the card editor opens, edits and closes", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByText("Write pricing page copy").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Add Task").click();
  await dialog.getByPlaceholder("Enter").first().fill("Check totals");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Check totals")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the date picker works inside the card editor", async ({ page, pageErrors }) => {
  await page.goto("/kanban/launch");
  await page.getByText("Write pricing page copy").click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("button", { hasText: /date/i }).first().click();
  await page.locator(".vc-day-content", { hasText: /^15$/ }).first().click();
  // Choosing a day closes the picker, so reopen it to set the hour
  await expect(page.locator(".vc-day-content")).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Due/ }).click();
  await page.locator(".vc-time-select-group select").first().selectOption("9");
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: { dueDate?: string }[] }[] }[];
      const due = boards[0]!.columns[0]!.cards[0]!.dueDate;
      return due ? [new Date(due).getDate(), new Date(due).getHours()] : null;
    })
    .toEqual([15, 9]);

  // v-calendar throws these in version 0.8.2 too. Anything else is a new problem.
  const known = /dayIndex|Maximum call stack/;
  pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((message) => !known.test(message)));
});

test("deleting a board asks first and Enter confirms", async ({ page }) => {
  await page.goto("/kanban/reading");
  await page.locator("#kanban-cols-container").waitFor();
  await page.locator(".absolute.top-4 button").last().click();
  await page.getByRole("menuitem", { name: "Delete Board" }).click();
  await expect(page.getByRole("dialog")).toContainText("Reading List");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => ((await savedData(page)).boards as unknown[]).length).toBe(2);
});
