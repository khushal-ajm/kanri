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

type Board = { id: string; title: string; columns: { title: string; cards: { name: string }[] }[] };

const columns = async (page: Page, boardId = "launch") => {
  const board = ((await savedData(page)).boards as Board[]).find((b) => b.id === boardId)!;
  return Object.fromEntries(board.columns.map((c) => [c.title, c.cards.map((card) => card.name)]));
};

const column = (page: Page, name: string) => page.getByRole("region", { name });
const card = (page: Page, name: string) => page.getByRole("group", { name });
const undo = (page: Page) => page.getByRole("status").getByRole("button", { name: "Undo" });

const pricing = "Write pricing page copy";
const sync = "Explore offline sync";
const crash = "Fix import crash";

test.beforeEach(async ({ page }) => {
  await page.goto("/kanban/launch");
  await expect(card(page, pricing)).toBeVisible();
});

test("several cards can be typed in a row", async ({ page }) => {
  await column(page, "Backlog").getByRole("button", { name: "Add card", exact: true }).click();
  await page.keyboard.type("First");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Second");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Not added");
  await page.keyboard.press("Escape");
  await expect(page.getByPlaceholder("Enter a card name...")).toHaveCount(0);
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([pricing, sync, "First", "Second"]);
});

test("a card can be added to the top", async ({ page }) => {
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Add card to the top" }).click();
  await expect(page.getByPlaceholder("Enter a card name...")).toBeFocused();
  await page.waitForTimeout(500);
  await page.keyboard.type("Call the venue");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columns(page)).Backlog).toEqual(["Call the venue", pricing, sync]);
});

test("a column can be renamed from its menu", async ({ page }) => {
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("To do next");
  await page.keyboard.press("Enter");
  await expect.poll(async () => Object.keys(await columns(page))).toEqual(["To do next", "In Progress"]);
});

test("a deleted card comes back in the same place with Undo", async ({ page }) => {
  await card(page, pricing).hover();
  await card(page, pricing).getByRole("button", { name: "More card actions" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("status")).toContainText(`Deleted “${pricing}”`);
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([sync]);

  await undo(page).click();
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([pricing, sync]);
  await expect(page.getByRole("status")).toHaveText("");
});

test("a deleted column comes back with its cards, even from another board", async ({ page }) => {
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Delete column" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => Object.keys(await columns(page))).toEqual(["In Progress"]);

  await page.getByRole("navigation").getByRole("link", { name: "Reading List" }).click();
  await expect(page.getByRole("heading", { name: "Reading List" })).toBeVisible();
  await undo(page).click();
  await expect
    .poll(() => columns(page))
    .toEqual({ Backlog: [pricing, sync], "In Progress": [crash] });
});

test("all cards in a column can be deleted and restored", async ({ page }) => {
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Delete all cards" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([]);
  await undo(page).click();
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([pricing, sync]);
});

test("a card can be renamed in place, or left alone with Escape", async ({ page }) => {
  await card(page, pricing).hover();
  await card(page, pricing).getByRole("button", { name: "Rename card" }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Pricing copy");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await columns(page)).Backlog).toEqual(["Pricing copy", sync]);

  await card(page, sync).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await expect(page.getByRole("textbox", { name: "Rename card" })).toBeFocused();
  await page.keyboard.type("nope");
  await page.keyboard.press("Escape");
  await expect(card(page, sync)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a card can be duplicated and moved from its menu", async ({ page }) => {
  await card(page, pricing).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([pricing, sync, `${pricing} (copy)`]);

  await card(page, sync).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Move to" }).click();
  await page.getByRole("menuitem", { name: /Product Launch/ }).click();
  await page.getByRole("menuitem", { name: "In Progress" }).click();
  await expect.poll(async () => (await columns(page))["In Progress"]).toEqual([crash, sync]);
});

test("a card opens from the keyboard", async ({ page }) => {
  await card(page, pricing).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

const drag = async (page: Page, from: string, to: string) => {
  const start = (await card(page, from).boundingBox())!;
  const end = (await card(page, to).boundingBox())!;
  await page.mouse.move(start.x + 40, start.y + 15);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(start.x + 50, start.y + 25, { steps: 5 });
  await page.mouse.move(end.x + 40, end.y + 5, { steps: 20 });
  await page.waitForTimeout(300);
  await page.mouse.up();
};

test("a card can be dragged to another column without opening it", async ({ page }) => {
  await drag(page, pricing, crash);
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([sync]);
  expect((await columns(page))["In Progress"]!.toSorted()).toEqual([crash, pricing].toSorted());
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("dragging with a filter on moves the right card", async ({ page }) => {
  await page.getByRole("textbox", { name: "Filter cards" }).fill("sync");
  await expect(card(page, pricing)).toHaveCount(0);
  const start = (await card(page, sync).boundingBox())!;
  // The drag library drops where the dragged card's centre is, so aim that at the empty card list
  const end = (await column(page, "In Progress").locator(".column-cards").boundingBox())!;
  await page.mouse.move(start.x + 40, start.y + 15);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(start.x + 50, start.y + 25, { steps: 5 });
  await page.mouse.move(end.x + 60, end.y + end.height / 2 - (start.height / 2 - 15), { steps: 20 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect.poll(async () => (await columns(page)).Backlog).toEqual([pricing]);
  expect((await columns(page))["In Progress"]!.toSorted()).toEqual([sync, crash].toSorted());
});

test("the Undo message waits while the pointer is on it, then goes away", async ({ page }) => {
  await page.clock.install();
  await card(page, pricing).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await undo(page).hover();
  await page.clock.runFor(20_000);
  await expect(undo(page)).toBeVisible();
  await page.mouse.move(5, 5);
  await page.clock.runFor(9_000);
  await expect(undo(page)).toHaveCount(0);
});

test("filtering, zoom and renaming work from the header", async ({ page }) => {
  await page.getByRole("textbox", { name: "Filter cards" }).fill("pricing");
  await expect(card(page, sync)).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filter" }).click();
  await expect(card(page, sync)).toBeVisible();

  await page.getByRole("button", { name: "Board options" }).click();
  await page.getByRole("menuitem", { name: "Increase zoom level" }).click();
  // The rest of the page is hidden from roles while the menu is open
  await page.keyboard.press("Escape");
  await expect.poll(async () => (await column(page, "Backlog").boundingBox())!.width).toBe(384);

  await page.getByRole("heading", { name: "Product Launch" }).getByRole("button").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Spring Launch");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Spring Launch" })).toBeVisible();
});

test.describe("with more cards than fit", () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, name: `Card ${i}` }));
  test.use({
    saved: {
      boards: [{ id: "launch", title: "Full", columns: [{ id: "x", title: "Long", cards: [{ id: "p", name: pricing }, ...many] }] }],
      pins: [],
    },
  });

  test("the column scrolls inside and Add card stays visible", async ({ page }) => {
    const add = column(page, "Long").getByRole("button", { name: "Add card", exact: true });
    await expect(add).toBeInViewport({ ratio: 1 });
    await add.click();
    await page.keyboard.type("Newest");
    await page.keyboard.press("Enter");
    await expect(card(page, "Newest")).toBeInViewport();
  });
});
