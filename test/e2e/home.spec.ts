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

const tiles = (page: Page) => page.getByRole("main").getByRole("article");
const titles = (page: Page) => tiles(page).getByRole("heading").allTextContents();
const main = (page: Page) => page.getByRole("main");

const choose = async (page: Page, board: string, action: string) => {
  await page.getByRole("button", { name: `${board} options` }).click();
  await page.getByRole("menuitem", { name: action }).click();
};

test("boards can be searched", async ({ page }) => {
  await page.goto("/");
  await expect(tiles(page)).toHaveCount(3);
  await expect(tiles(page).filter({ hasText: "Product Launch" })).toContainText("2 columns, 3 cards, edited Dec 10");

  const search = main(page).getByRole("textbox", { name: "Search boards" });
  await search.fill("READ");
  await expect.poll(() => titles(page)).toEqual(["Reading List"]);
  await search.fill("zzz");
  await expect(main(page)).toContainText("No boards match “zzz”.");
  await page.keyboard.press("Escape");
  await expect(tiles(page)).toHaveCount(3);
});

test("the chosen order is saved", async ({ page }) => {
  await page.goto("/");
  await expect.poll(() => titles(page)).toEqual(["Home Renovation", "Reading List", "Product Launch"]);
  await page.getByRole("button", { name: "Newest first" }).click();
  await page.getByRole("menuitemradio", { name: "Last edited" }).click();
  await expect.poll(() => titles(page)).toEqual(["Reading List", "Product Launch", "Home Renovation"]);

  await page.getByRole("button", { name: "Recently edited first" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Reverse order" }).click();
  await expect.poll(() => titles(page)).toEqual(["Home Renovation", "Product Launch", "Reading List"]);
  await page.reload();
  await expect(page.getByRole("button", { name: "Least recently edited first" })).toBeVisible();
});

test("a board can be renamed, pinned, duplicated and deleted from its menu", async ({ page }) => {
  await page.goto("/");
  await choose(page, "Reading List", "Pin to sidebar");
  await expect(tiles(page).filter({ hasText: "Reading List" }).getByRole("img", { name: "Pinned" })).toBeVisible();

  await choose(page, "Reading List", "Rename");
  await page.getByRole("dialog").getByRole("textbox").fill("Books");
  await page.keyboard.press("Enter");
  await expect(main(page).getByRole("link", { name: "Books" })).toBeVisible();

  await choose(page, "Books", "Duplicate");
  await expect(page.getByRole("status")).toContainText("Duplicated “Books”");
  await expect(tiles(page)).toHaveCount(4);

  await choose(page, "Home Renovation", "Delete board");
  await expect(page.getByRole("dialog")).toContainText("Home Renovation");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(tiles(page)).toHaveCount(3);
  await expect
    .poll(async () => ((await savedData(page)).pins as { title: string }[]).map((pin) => pin.title))
    .toEqual(["Product Launch", "Books"]);
});

test("the New board tile opens the new-board dialog, and a tile opens its board", async ({ page }) => {
  await page.goto("/");
  await main(page).getByRole("button", { name: "New board" }).click();
  await expect(page.getByLabel("Board name")).toBeFocused();
  await page.keyboard.press("Escape");
  await main(page).getByRole("link", { name: "Product Launch" }).click();
  await expect(page).toHaveURL(/kanban\/launch/);
});

test.describe("without any boards", () => {
  test.use({ saved: {} });

  test("the first board is created on the page, without showing the list", async ({ page }) => {
    await page.addInitScript(() => {
      const seen = window as unknown as { sawList?: boolean };
      new MutationObserver(() => {
        if (document.querySelector("main article")) seen.sawList = true;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Create your first board" })).toBeVisible();
    await expect(page.getByLabel("Board name")).toBeFocused();
    await page.keyboard.type("Trip");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/kanban\//);
    await expect(page.getByRole("heading", { name: "Trip" })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { sawList?: boolean }).sawList)).toBeUndefined();
  });

  test("boards can be imported instead", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /Import from Kanri/ }).click();
    await expect(page).toHaveURL(/import/);
  });
});

test("deleting the last board shows the first-run page", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Reading List", "Home Renovation", "Product Launch"]) {
    await choose(page, name, "Delete board");
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "Create your first board" })).toBeVisible();
});
