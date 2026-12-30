/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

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

// An agent changes or moves the card open in the card editor: the editor must
// show the change, and my own edits must keep reaching the card.

import type { Page } from "@playwright/test";
import { agentRequest, expect, sampleData, savedData, test } from "./fixtures";

test.use({ saved: { ...sampleData(), agentAccessEnabled: true } });

type SavedCard = { name: string; priority?: string };
const savedColumns = async (page: Page) =>
  ((await savedData(page)).boards as { columns: { title: string; cards: SavedCard[] }[] }[])[0]!.columns.map((c) => ({
    title: c.title,
    cards: c.cards.map((card) => card.name),
  }));

/** Reads card #3 as an agent and sends a change with its version. */
const agentChanges = async (page: Page, tool: string, args: Record<string, unknown>) => {
  const read = await agentRequest(page, "kanri_get_card", { cardNumber: 3 });
  const result = await agentRequest(page, tool, { cardNumber: 3, version: read.structuredContent!.version, ...args });
  expect(result.isError, result.content[0]?.text).toBeFalsy();
  return result;
};

test.beforeEach(async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Fix import crash" }).getByText("Fix import crash").click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("the open card editor shows an agent's rename, and clicking out of the name keeps it", async ({ page }) => {
  const name = page.getByRole("dialog").getByLabel("Card name");
  await expect(name).toHaveValue("Fix import crash");

  await agentChanges(page, "kanri_update_card", { name: "Fix CSV import crash" });
  await expect(name).toHaveValue("Fix CSV import crash");

  await name.click();
  await page.getByRole("dialog").getByText("#3").click();
  await expect.poll(() => savedColumns(page)).toContainEqual({ title: "In Progress", cards: ["Fix CSV import crash"] });
  await page.waitForTimeout(300); // a stale save would land after the autosave delay
  expect(await savedColumns(page)).toContainEqual({ title: "In Progress", cards: ["Fix CSV import crash"] });
});

test("my edits still save after an agent moves the open card to another column", async ({ page }) => {
  await agentChanges(page, "kanri_move_card", { columnId: "todo", position: 0 });
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Column", { exact: true })).toHaveValue("todo");

  const name = dialog.getByLabel("Card name");
  await name.fill("Fix import crash on Windows");
  await name.press("Enter");

  await expect
    .poll(() => savedColumns(page))
    .toEqual([
      { title: "Backlog", cards: ["Fix import crash on Windows", "Write pricing page copy", "Explore offline sync"] },
      { title: "In Progress", cards: [] },
    ]);
});
