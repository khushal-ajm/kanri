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

const nav = "navigation";

test("the sidebar opens pinned and recent boards", async ({ page }) => {
  await page.goto("/");
  const sidebar = page.getByRole(nav);
  await sidebar.getByRole("link", { name: "Product Launch" }).click();
  await expect(page).toHaveURL(/kanban\/launch/);
  await expect(sidebar.getByRole("link", { name: "Product Launch" })).toHaveAttribute("aria-current", "page");

  await sidebar.getByRole("link", { name: "Reading List" }).click();
  await expect(page).toHaveURL(/kanban\/reading/);
  await expect(page.getByRole("heading", { name: "Reading List" })).toBeVisible();
});

test("New board is available on every page", async ({ page }) => {
  for (const path of ["/kanban/launch", "/settings", "/import"]) {
    await page.goto(path);
    await page.getByRole(nav).getByRole("button", { name: "New board" }).click();
    await expect(page.getByLabel("Board name")).toBeFocused();
  }
});

test("the sidebar stays collapsed after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await expect.poll(async () => (await savedData(page)).sidebarCollapsed).toBe(true);

  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
});

test("a narrow window collapses the sidebar without saving that", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/");
  await expect(page.getByRole(nav).getByRole("link", { name: "Product Launch" })).toBeVisible();
  await expect(page.getByRole(nav).getByText("Recent")).toHaveCount(0);
  expect((await savedData(page)).sidebarCollapsed).toBeUndefined();
});
