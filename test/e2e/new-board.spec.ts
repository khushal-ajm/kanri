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

test("a new board opens as soon as it is created", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: /new board/i }).click();
  await expect(page.getByLabel("Board name")).toBeFocused();

  await page.getByRole("button", { name: "Create Board" }).click();
  await expect(page.getByText("Board name cannot be empty")).toBeVisible();

  await page.getByLabel("Board name").fill("Trip to Lisbon");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Trip to Lisbon" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Work in progress" })).toBeVisible();

  await expect
    .poll(async () => ((await savedData(page)).boards as { title: string }[]).map((b) => b.title))
    .toContain("Trip to Lisbon");
});

test("the form starts with the columns Backlog, Todo, Work in progress and Done", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: /new board/i }).click();
  const columns = page.getByRole("group", { name: "Columns" }).getByRole("textbox");
  await expect(columns).toHaveCount(4);
  for (const [index, title] of ["Backlog", "Todo", "Work in progress", "Done"].entries()) {
    await expect(columns.nth(index)).toHaveValue(title);
  }

  await page.getByLabel("Board name").fill("Release");
  await page.getByRole("button", { name: "Create Board" }).click();
  await expect(page).toHaveURL(/kanban\//);
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { title: string; columns: { title: string }[] }[];
      return boards.find((b) => b.title === "Release")?.columns.map((c) => c.title);
    })
    .toEqual(["Backlog", "Todo", "Work in progress", "Done"]);
});

test("two example boards do not share cards", async ({ page }) => {
  for (const name of ["First trip", "Second trip"]) {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("button", { name: /new board/i }).click();
    await page.getByLabel("Board name").fill(name);
    await page.getByLabel("Include example cards").check();
    await page.getByRole("button", { name: "Create Board" }).click();
    // The list on Home shows the name too, so wait for the board itself
    await expect(page).toHaveURL(/kanban\//);
    await expect
      .poll(async () => ((await savedData(page)).boards as { title: string }[]).map((b) => b.title))
      .toContain(name);
  }
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: { id: string }[] }[] }[];
      const ids = boards.slice(-2).flatMap((b) => b.columns.flatMap((c) => c.cards.map((x) => x.id)));
      return [ids.length, new Set(ids).size];
    })
    .toEqual([6, 6]);
});
