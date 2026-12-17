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
  await dialog.getByText("Add subtask").click();
  await dialog.getByPlaceholder("Enter").first().fill("Check totals");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Check totals")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the date picker works inside the card editor", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByText("Write pricing page copy").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Set due date" }).click();
  await dialog.locator(".vc-day-content", { hasText: /^15$/ }).first().click();
  await dialog.locator(".vc-time-select-group select").first().selectOption("9");

  type SavedCard = { dueDate?: string | null; isDueDateCompleted?: boolean; isDueDateCounterRelative?: boolean };
  const card = async () =>
    ((await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[])[0]!.columns[0]!.cards[0]!;
  await expect
    .poll(async () => {
      const due = (await card()).dueDate;
      return due ? [new Date(due).getDate(), new Date(due).getHours()] : null;
    })
    .toEqual([15, 9]);

  await dialog.getByLabel("Mark as complete").check();
  await dialog.getByLabel("Show as countdown").check();
  await expect.poll(card).toMatchObject({ isDueDateCompleted: true, isDueDateCounterRelative: true });
  await dialog.getByRole("button", { name: "Remove due date" }).click();
  await expect.poll(card).toMatchObject({ dueDate: null, isDueDateCompleted: false });
  await expect(dialog.getByLabel("Mark as complete")).toHaveCount(0);
});

test("deleting a board asks first and Enter confirms", async ({ page }) => {
  await page.goto("/kanban/reading");
  await page.locator("#kanban-cols-container").waitFor();
  await page.getByRole("button", { name: "Board options" }).click();
  await page.getByRole("menuitem", { name: "Delete Board" }).click();
  await expect(page.getByRole("dialog")).toContainText("Reading List");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => ((await savedData(page)).boards as unknown[]).length).toBe(2);
});

test.describe("text still being typed in the card editor is saved", () => {
  type SavedCard = { name: string; description?: string; tags: { text: string }[] };
  const firstCard = async (page: Page) =>
    ((await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[])[0]!.columns[0]!.cards[0]!;

  const openEditor = async (page: Page) => {
    await page.goto("/kanban/launch");
    await page.getByText("Write pricing page copy").click();
    return page.getByRole("dialog");
  };

  test("a description, on Escape", async ({ page }) => {
    const dialog = await openEditor(page);
    await dialog.locator(".tiptap").click();
    await page.keyboard.type("Ask finance first");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect.poll(async () => (await firstCard(page)).description).toBe("<p>Ask finance first</p>");
  });

  test("a title, on Escape", async ({ page }) => {
    const dialog = await openEditor(page);
    await dialog.getByRole("textbox", { name: "Card name" }).fill("Write the pricing page");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect.poll(async () => (await firstCard(page)).name).toBe("Write the pricing page");
  });

  for (const [how, close] of [
    ["a click outside", (page: Page) => page.mouse.click(5, 5)],
    ["Escape", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`a tag, on ${how}`, async ({ page }) => {
      const dialog = await openEditor(page);
      await dialog.getByRole("button", { name: "Add tag" }).click();
      await page.keyboard.type("urgent");
      await close(page);
      await expect(dialog).toHaveCount(0);
      await expect.poll(async () => (await firstCard(page)).tags.map((tag) => tag.text)).toEqual(["urgent"]);
    });
  }
});

test("board shortcuts do nothing while a dialog is open", async ({ page }) => {
  await page.goto("/kanban/launch");
  const columns = page.locator(".kanban-column");
  await expect(columns).toHaveCount(2);

  await page.getByRole("navigation").getByRole("button", { name: "New board" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Control+b");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(columns).toHaveCount(2);

  await page.keyboard.press("Control+b");
  await expect(columns).toHaveCount(3);
});
