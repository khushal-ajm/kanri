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

import type { Page } from "@playwright/test";
import { expect, savedData, test } from "./fixtures";

const login = { id: "t-login", text: "Login", color: "#db2777" };
const release = { id: "t-release", text: "Release 2.0", color: "#9333ea" };
const docs = { id: "t-docs", text: "Docs", color: "#ca8a04" };

const dead = "Login page: login button is dead";
const loop = "Fix the redirect loop";
const intro = "Rewrite long intro";
const guide = "Write the migration guide";
const form = "New sign-in form";

test.use({
  saved: {
    boards: [
      {
        id: "launch",
        title: "Kanri 2.0",
        globalTags: [login, release, docs],
        columns: [
          {
            id: "todo",
            title: "Backlog",
            cards: [
              { id: "c1", number: 1, name: dead, type: "bug", priority: "high", tags: [login, release] },
              { id: "c2", number: 2, name: intro, type: "story", priority: "low", tags: [docs] },
              { id: "c3", number: 3, name: loop, type: "bug", priority: "urgent", tags: [login], description: "<p>Seen on slow networks after a login.</p>" },
            ],
          },
          {
            id: "doing",
            title: "In Progress",
            cards: [
              { id: "c4", number: 4, name: guide, type: "task", tags: [docs, release] },
              { id: "c5", number: 5, name: form, type: "story", priority: "high", tags: [login] },
            ],
          },
        ],
      },
      { id: "reading", title: "Reading List", columns: [] },
    ],
    pins: [],
    lastCardNumber: 5,
  },
});

const card = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const column = (page: Page, name: string) => page.getByRole("region", { name });
const field = (page: Page) => page.getByLabel("Filter cards", { exact: true });
const shownCards = (page: Page) => page.locator(".kanban-card").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));

test.beforeEach(async ({ page }) => {
  await page.goto("/kanban/launch");
  await expect(card(page, dead)).toBeVisible();
});

test("the shortcut reaches the field, and text finds the right cards", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+f");
  await expect(field(page)).toBeFocused();
  await page.keyboard.type("login");
  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);
  await expect(column(page, "Backlog")).toContainText("2 of 3");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(field(page)).toHaveValue("login");
  await page.keyboard.press("Escape");
  await expect(card(page, intro)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(field(page)).not.toBeFocused();
});

test("the shortcut does nothing behind a dialog", async ({ page }) => {
  // Not the middle of the card, where a tag is
  await card(page, dead).getByText(dead).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(field(page)).not.toBeFocused();
});

test("no matches offers a way back", async ({ page }) => {
  await field(page).fill("nothing like this");
  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeInViewport({ ratio: 1 });
  await expect(column(page, "Backlog")).toContainText("No matching cards");
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect.poll(() => shownCards(page)).toHaveLength(5);
});

test("the filter stays while another board is open", async ({ page }) => {
  await field(page).fill("intro");
  await page.getByRole("navigation").getByRole("link", { name: "Reading List" }).click();
  await expect(field(page)).toHaveValue("");
  await page.getByRole("navigation").getByRole("link", { name: "Kanri 2.0" }).click();
  await expect(field(page)).toHaveValue("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
});

test("deleting all cards says how many are hidden", async ({ page }) => {
  await field(page).fill("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Delete all cards" }).click();
  await expect(page.getByRole("dialog")).toContainText("Delete all 3 cards in the column 'Backlog'? 2 of them are hidden by the filter.");
});

test("renaming and deleting reach the card that is shown", async ({ page }) => {
  await field(page).fill("redirect");
  await expect.poll(() => shownCards(page)).toEqual([loop]);
  const names = async () => {
    const [board] = (await savedData(page)).boards as { columns: { cards: { name: string }[] }[] }[];
    return board!.columns[0]!.cards.map(({ name }) => name);
  };
  await card(page, loop).hover();
  await card(page, loop).getByRole("button", { name: "Rename card" }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Redirect fixed");
  await page.keyboard.press("Enter");
  await expect.poll(names).toEqual([dead, intro, "Redirect fixed"]);

  await card(page, "Redirect fixed").getByText("Redirect fixed").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(names).toEqual([dead, intro]);
});

test("editing a card so it no longer matches hides it and leaves the editor open", async ({ page }) => {
  await field(page).fill("redirect");
  await expect.poll(() => shownCards(page)).toEqual([loop]);
  await card(page, loop).getByText(loop).click();
  const editor = page.getByRole("dialog", { name: "Edit card" });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Card name" }).fill("Something else");
  await editor.getByRole("textbox", { name: "Card name" }).blur();
  await expect(editor).toBeVisible();
  await expect(card(page, loop)).toHaveCount(0);
  await expect(card(page, "Something else")).toHaveCount(0);
  await expect.poll(async () => {
    const [board] = (await savedData(page)).boards as { columns: { cards: { name: string }[] }[] }[];
    return board!.columns[0]!.cards.map(({ name }) => name);
  }).toEqual([dead, intro, "Something else"]);
});

const chips = (page: Page) => page.getByRole("group", { name: "Active filters" }).locator(".edit");
const menuButton = (page: Page) => page.getByRole("button", { name: /^All filters/ });

test("the menu combines filters, with counts, any or all, and excluding", async ({ page }) => {
  await menuButton(page).click();
  const menu = page.getByRole("dialog", { name: "All filters" });
  await expect(menu.getByText("Bug", { exact: true }).locator("..")).toContainText("2");
  await menu.getByRole("checkbox", { name: /^Bug/ }).check();
  await expect(chips(page)).toHaveText(["Type is Bug"]);
  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);

  await menu.getByRole("checkbox", { name: /^Login/ }).check();
  await menu.getByRole("checkbox", { name: /^Release 2.0/ }).check();
  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);
  await menu.getByRole("button", { name: "All", exact: true }).click();
  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Login and Release 2.0"]);
  await expect.poll(() => shownCards(page)).toEqual([dead]);

  await menu.getByRole("button", { name: "Hide cards with Release 2.0" }).click();
  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Login", "Tag is not Release 2.0"]);
  await expect.poll(() => shownCards(page)).toEqual([loop]);

  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(menuButton(page)).toBeFocused();
  await expect(chips(page)).toHaveCount(3);
});

test("a chip can be changed, flipped and removed", async ({ page }) => {
  await menuButton(page).click();
  await page.getByRole("checkbox", { name: /^Bug/ }).check();
  await page.getByRole("checkbox", { name: /^High/ }).check();
  await page.keyboard.press("Escape");

  await chips(page).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "is not" }).click();
  await expect(chips(page).first()).toHaveText("Type is not Bug");
  await expect.poll(() => shownCards(page)).toEqual([form]);
  await page.getByRole("dialog").getByRole("checkbox", { name: /^Task/ }).check();
  await expect(chips(page)).toHaveText(["Type is not Bug or Task", "Priority is High"]);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Remove filter: Type is not Bug or Task" }).click();
  await expect(page.getByRole("button", { name: "Remove filter: Priority is High" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveCount(0);
  await expect(field(page)).toBeFocused();
});

test("clearing everything can be undone, and a dead end offers the part to remove", async ({ page }) => {
  await menuButton(page).click();
  await page.getByRole("checkbox", { name: /^Bug/ }).check();
  await page.keyboard.press("Escape");
  await field(page).fill("intro");
  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "“intro” 2 cards" })).toBeVisible();

  await page.getByRole("group", { name: "Active filters" }).getByRole("button", { name: "Clear all" }).click();
  await expect.poll(() => shownCards(page)).toHaveLength(5);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(field(page)).toHaveValue("intro");
  await page.getByRole("button", { name: "Type is Bug 1 card" }).click();
  await expect.poll(() => shownCards(page)).toEqual([intro]);
});

test("typing names a filter, and Enter adds it", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+f");
  await page.keyboard.type("login bug");
  await expect(page.getByRole("option", { name: /^Type is Bug/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("option", { name: /^Type is Bug/ })).toContainText("2");
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveText(["Type is Bug"]);
  await expect(field(page)).toHaveValue("login ");
  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);

  await page.keyboard.type("release");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Release 2.0"]);
  await expect.poll(() => shownCards(page)).toEqual([dead]);
});

test("Enter keeps a word that only starts like a filter", async ({ page }) => {
  await field(page).click();
  await page.keyboard.type("log");
  await expect(page.getByRole("option", { name: /^Tag is Login/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(chips(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("log");
});

test("filters can be typed out, excluded and picked from the list", async ({ page }) => {
  await field(page).click();
  await page.keyboard.type("type:bug,story -tag:docs ");
  await expect(chips(page)).toHaveText(["Type is Bug or Story", "Tag is not Docs"]);
  await expect(field(page)).toHaveValue("");
  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);

  await page.getByRole("option", { name: /^Priority/ }).click();
  await expect(field(page)).toHaveValue("priority:");
  // A prefix alone hides nothing
  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);
  await page.getByRole("option", { name: /^Priority is Urgent/ }).click();
  await expect.poll(() => shownCards(page)).toEqual([loop]);
});

test("a tag or type on a card filters by it, without opening the card", async ({ page }) => {
  await card(page, dead).getByRole("button", { name: "Filter by tag: Release 2.0" }).click();
  await expect(chips(page)).toHaveText(["Tag is Release 2.0"]);
  await expect.poll(() => shownCards(page)).toEqual([dead, guide]);
  await card(page, dead).getByRole("button", { name: "Filter by Bug" }).click();
  await expect.poll(() => shownCards(page)).toEqual([dead]);
  await card(page, dead).getByRole("button", { name: "Filter by Bug" }).click();
  await expect(chips(page)).toHaveText(["Tag is Release 2.0"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("dragging from a tag moves the card and does not filter", async ({ page }) => {
  const start = (await card(page, intro).getByRole("button", { name: "Filter by tag: Docs" }).boundingBox())!;
  const end = (await card(page, form).boundingBox())!;
  await page.mouse.move(start.x + 10, start.y + 8);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(start.x + 20, start.y + 18, { steps: 5 });
  await page.mouse.move(end.x + 40, end.y + 5, { steps: 20 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(column(page, "In Progress").getByRole("group", { name: intro })).toBeVisible();
  await expect(chips(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a match in the description shows its line", async ({ page }) => {
  await field(page).fill("networks");
  await expect(card(page, loop).locator("mark")).toHaveText("networks");
  await expect(card(page, loop)).toContainText("Seen on slow networks after a login.");
});

type SavedCard = { name: string; type?: string; priority?: string; tags?: { text: string }[] };

test("a new card takes what the filter is sure of, and matches", async ({ page }) => {
  await field(page).click();
  await page.keyboard.type("type:bug priority:high,urgent tag:login ");
  await expect(chips(page)).toHaveCount(3);
  await column(page, "In Progress").getByRole("button", { name: "Add card", exact: true }).click();
  await expect(column(page, "In Progress")).toContainText("Your filter adds: Bug and Login.");
  await page.keyboard.type("Session expires");
  await page.keyboard.press("Enter");
  const added = async () => {
    const [board] = (await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[];
    const found = board!.columns[1]!.cards.find(({ name }) => name === "Session expires");
    return found && { type: found.type, priority: found.priority, tags: found.tags?.map(({ text }) => text) };
  };
  await expect.poll(added).toEqual({ type: "bug", priority: undefined, tags: ["Login"] });
  // Its priority was unclear, so it does not match yet
  await expect(card(page, "Session expires")).toContainText("Not in this filter");
});

test("a new card that does not match stays until the filter changes", async ({ page }) => {
  await field(page).fill("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await column(page, "Backlog").getByRole("button", { name: "Add card", exact: true }).click();
  await page.keyboard.type("Something else");
  await page.keyboard.press("Enter");
  await expect(card(page, "Something else")).toContainText("Shown because you just added it.");
  await page.keyboard.press("Escape");
  await field(page).fill("intr");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await field(page).fill("");
  await expect(card(page, "Something else")).toBeVisible();
  await expect(card(page, "Something else")).not.toContainText("Not in this filter");
});

test("editing a kept card so it matches hides the kept line", async ({ page }) => {
  await field(page).fill("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await column(page, "Backlog").getByRole("button", { name: "Add card", exact: true }).click();
  await page.keyboard.type("Something else");
  await page.keyboard.press("Enter");
  await expect(card(page, "Something else")).toContainText("Not in this filter");
  await page.keyboard.press("Escape");
  await card(page, "Something else").getByText("Something else").click();
  const editor = page.getByRole("dialog", { name: "Edit card" });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Card name" }).fill("Something intro");
  await editor.getByRole("textbox", { name: "Card name" }).blur();
  await editor.getByRole("button", { name: "Close" }).click();
  await expect(card(page, "Something intro")).toBeVisible();
  await expect(card(page, "Something intro")).not.toContainText("Not in this filter");
});

test("a kept card stays when another board's filter changes", async ({ page }) => {
  await field(page).fill("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await column(page, "Backlog").getByRole("button", { name: "Add card", exact: true }).click();
  await page.keyboard.type("Something else");
  await page.keyboard.press("Enter");
  await expect(card(page, "Something else")).toContainText("Shown because you just added it.");
  await page.keyboard.press("Escape");
  await page.getByRole("navigation").getByRole("link", { name: "Reading List" }).click();
  await expect(page.getByRole("heading", { name: "Reading List" })).toBeVisible();
  await expect(field(page)).toHaveValue("");
  await field(page).fill("notes");
  await page.getByRole("navigation").getByRole("link", { name: "Kanri 2.0" }).click();
  await expect(page.getByRole("heading", { name: "Kanri 2.0" })).toBeVisible();
  await expect(field(page)).toHaveValue("intro");
  await expect(card(page, "Something else")).toBeVisible();
  await expect(card(page, "Something else")).toContainText("Shown because you just added it.");
});

test("a filter can be saved, used, removed and brought back", async ({ page }) => {
  await field(page).click();
  await page.keyboard.type("type:bug ");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save filter" }).click();
  await page.keyboard.type("All bugs");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Save filter" })).toBeFocused();
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect.poll(() => shownCards(page)).toHaveLength(5);

  await field(page).click();
  await page.getByRole("option", { name: /^All bugs/ }).click();
  await expect(chips(page)).toHaveText(["Type is Bug"]);
  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);

  await menuButton(page).click();
  await page.getByRole("button", { name: "Remove saved filter: All bugs" }).click();
  await expect(page.getByRole("region", { name: "Saved filters" })).toHaveCount(0);
  // The message about clearing fades out first
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () => ((await savedData(page)).boards as { savedFilters?: { name: string }[] }[])[0]!.savedFilters?.map(({ name }) => name))
    .toEqual(["All bugs"]);
});

test("after a restart the filter is off, and the last one is offered", async ({ page }) => {
  await field(page).click();
  await page.keyboard.type("type:bug ");
  await expect.poll(async () => Object.keys(((await savedData(page)).lastFilters as object) ?? {})).toEqual(["launch"]);
  await page.reload();
  await expect.poll(() => shownCards(page)).toHaveLength(5);
  await field(page).click();
  await page.getByRole("option", { name: /^Use the last filter again/ }).click();
  await expect(chips(page)).toHaveText(["Type is Bug"]);
});
