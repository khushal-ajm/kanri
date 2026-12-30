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
import { expect, sampleData, savedData, test, untilReloaded } from "./fixtures";

type SavedCard = { id: string; name: string; number?: number };
type SavedBoard = { id: string; title: string; columns: { title: string; cards: SavedCard[] }[] };

const card = (page: Page, name: string) => page.getByRole("group", { name });
const numbers = async (page: Page) =>
  Object.fromEntries(
    ((await savedData(page)).boards as SavedBoard[]).map((b) => [
      b.title,
      b.columns.flatMap((c) => c.cards.map((card) => `${card.name} ${card.number ?? "-"}`)),
    ]),
  );

test.describe("on a board", () => {
  const data = sampleData();
  const [launch] = data.boards as SavedBoard[];
  launch!.columns[0]!.cards.push({ id: "div", name: "---" }, { id: "old", name: "Never numbered" });

  test.use({ saved: data });

  test("every card shows its number, but a divider does not", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(card(page, "Write pricing page copy")).toContainText("#1");
    await expect(card(page, "Fix import crash")).toContainText("#3");
    // Numbered at load, after the saved counter
    await expect(card(page, "Never numbered")).toContainText("#4");
    await expect(card(page, "Divider")).not.toContainText("#");
  });

  test("a new card gets the next number, which survives a restart", async ({ page }) => {
    await page.goto("/kanban/launch");
    await page.getByRole("region", { name: "Backlog" }).getByRole("button", { name: "Add card", exact: true }).click();
    await page.keyboard.type("Brand new");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(card(page, "Brand new")).toContainText("#5");

    await page.waitForTimeout(400); // autosave waits 100ms
    await page.reload();
    await expect(card(page, "Never numbered")).toContainText("#4");
    await expect(card(page, "Brand new")).toContainText("#5");
  });

  test("the card editor shows the number", async ({ page }) => {
    await page.goto("/kanban/launch");
    await card(page, "Explore offline sync").getByText("Explore offline sync").click();
    await expect(page.getByRole("dialog")).toContainText("#2");
  });
});

test.describe("importing a Kanri board that is already here", () => {
  const [launch] = sampleData().boards as SavedBoard[];
  test.use({ files: { "/tmp/Imported.json": JSON.stringify({ ...launch, id: "copy", title: "Imported" }) } });

  test("gives the imported cards new numbers", async ({ page }) => {
    await page.goto("/import");
    await untilReloaded(page, () => page.getByRole("button", { name: "From Kanri" }).first().click());
    await expect(page.getByRole("navigation").getByRole("link", { name: "Imported" })).toBeVisible();
    await expect.poll(async () => (await numbers(page)).Imported).toEqual([
      "Write pricing page copy 4", "Explore offline sync 5", "Fix import crash 6",
    ]);
    expect((await numbers(page))["Product Launch"]).toEqual([
      "Write pricing page copy 1", "Explore offline sync 2", "Fix import crash 3",
    ]);
  });
});
