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

type SavedCard = {
  id: string;
  name: string;
  color?: string;
  description?: string;
  tasks: { name: string; finished: boolean }[];
  tags: { id: string; text: string }[];
};
type SavedBoard = { globalTags: { id: string; text: string }[]; columns: { title: string; cards: SavedCard[] }[] };

const tags = [
  { id: "bug", text: "Bug", color: "#dc2626" },
  { id: "backend", text: "Backend", color: "#0d9488" },
];
const tasks = ["Draft", "Review", "Ship"].map((name, i) => ({ id: name, name, finished: i === 0 }));

test.use({
  saved: {
    boards: [
      {
        id: "launch",
        title: "Launch",
        globalTags: tags,
        columns: [
          { id: "todo", title: "Backlog", cards: [{ id: "c1", name: "Pricing", tasks, tags: [tags[0]] }] },
          { id: "doing", title: "In Progress", cards: [] },
        ],
      },
    ],
    pins: [],
  },
});

const board = async (page: Page) => ((await savedData(page)).boards as SavedBoard[])[0]!;
const card = async (page: Page) => (await board(page)).columns.flatMap((c) => c.cards)[0]!;
const taskNames = async (page: Page) => (await card(page)).tasks.map((task) => task.name);
const tagNames = async (page: Page) => (await card(page)).tags.map((tag) => tag.text);

test.beforeEach(async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Pricing" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("tasks can be finished, renamed, deleted and typed in a row", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("1 of 3")).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Review" }).check();
  await expect(dialog.getByText("2 of 3")).toBeVisible();

  await dialog.getByRole("button", { name: "Ship", exact: true }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Ship it");
  await page.keyboard.press("Enter");
  await dialog.getByText("Draft").hover();
  await dialog.getByRole("button", { name: "Delete task Draft" }).click();

  await dialog.getByRole("button", { name: "Add task" }).click();
  for (const name of ["One", "Two"]) {
    await page.keyboard.type(name);
    await page.keyboard.press("Enter");
  }
  // Still being typed when the editor closes
  await page.keyboard.type("Three");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => taskNames(page)).toEqual(["Review", "Ship it", "One", "Two", "Three"]);
});

test("tasks can be reordered by dragging", async ({ page }) => {
  const from = (await page.getByRole("button", { name: "Draft", exact: true }).boundingBox())!;
  const to = (await page.getByRole("button", { name: "Ship", exact: true }).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 15);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(from.x + 20, from.y + 25, { steps: 5 });
  await page.mouse.move(to.x + 20, to.y + 25, { steps: 15 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect.poll(() => taskNames(page)).toEqual(["Review", "Ship", "Draft"]);
});

test("the card can be moved to another column and edited there", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Column", { exact: true }).selectOption("In Progress");
  await dialog.getByRole("button", { name: "Blue" }).click();
  await expect
    .poll(async () => (await board(page)).columns.map((c) => c.cards.map((x) => [x.name, x.color])))
    .toEqual([[], [["Pricing", "bg-blue-600"]]]);
});

test("tags are found, created and removed", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Add tag" }).click();
  await page.keyboard.type("back");
  await page.keyboard.press("Enter");
  await expect.poll(() => tagNames(page)).toEqual(["Bug", "Backend"]);

  await page.keyboard.type("Bac");
  await dialog.getByRole("option", { name: "Create “Bac”" }).click();
  await expect.poll(() => tagNames(page)).toEqual(["Bug", "Backend", "Bac"]);
  await expect.poll(async () => (await board(page)).globalTags.map((t) => t.text)).toEqual(["Bug", "Backend", "Bac"]);

  await dialog.getByRole("button", { name: "Remove tag Bug" }).click();
  await expect.poll(() => tagNames(page)).toEqual(["Backend", "Bac"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect.poll(() => tagNames(page)).toEqual(["Backend", "Bac", "Bug"]);

  await dialog.getByRole("button", { name: "Edit board tags" }).click();
  await expect(page.getByRole("dialog").getByRole("list", { name: "Board tags" })).toBeVisible();
});

test("typed text is kept and the click still lands when it is on something else", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Add tag" }).click();
  await page.keyboard.type("urgent");
  await dialog.getByRole("button", { name: "Blue" }).click();
  await expect.poll(() => tagNames(page)).toEqual(["Bug", "urgent"]);
  await expect.poll(async () => (await card(page)).color).toBe("bg-blue-600");

  for (const name of ["One", "Two", "Three", "Four", "Five"]) {
    await dialog.getByRole("button", { name: "Add task" }).click();
    await page.keyboard.type(name);
    await dialog.getByRole("button", { name: "Green" }).click();
    await dialog.getByRole("button", { name: "Red", exact: true }).click();
  }
  await dialog.getByRole("button", { name: "Add task" }).click();
  await page.keyboard.type("Six");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect.poll(() => taskNames(page)).toEqual([...["Draft", "Review", "Ship"], "One", "Two", "Three", "Four", "Five", "Six"]);
  await expect.poll(async () => (await card(page)).color).toBe("bg-red-600");
});

test("the description toolbar formats selected text", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Description" }).click();
  await page.keyboard.type("Ask finance");
  await page.keyboard.press("ControlOrMeta+a");
  await dialog.getByRole("button", { name: "Bold" }).click();
  await dialog.getByRole("button", { name: "Bulleted list" }).click();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect
    .poll(async () => (await card(page)).description)
    .toBe("<ul><li><p><strong>Ask finance</strong></p></li></ul>");
});

test("a card can be duplicated and deleted, with undo", async ({ page }) => {
  const names = async () => (await board(page)).columns[0]!.cards.map((c) => c.name);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Duplicate" }).click();
  await expect.poll(names).toEqual(["Pricing", "Pricing (copy)"]);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(names).toEqual(["Pricing (copy)"]);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect.poll(names).toEqual(["Pricing", "Pricing (copy)"]);
});

test("a custom colour can be typed as a code", async ({ page }) => {
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=color]").fill("#336699");
  await dialog.getByLabel("Color code").fill("#aabbcc");
  await expect.poll(async () => (await card(page)).color).toBe("#aabbcc");
});
