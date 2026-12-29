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
import { agentRequest, expect, sampleData, savedData, test, type SavedData } from "./fixtures";

type SavedCard = { name: string; tasks: object[]; journey?: { steps?: object; points?: { text: string }[]; finishedAt?: string; isOn?: boolean } };
type SavedBoards = { boards: { columns: { cards: SavedCard[] }[] }[] };

const card = (number: number, name: string, extra: object = {}) => ({ id: `c${number}`, number, name, tasks: [], tags: [], ...extra });
const tags = (...names: string[]) => names.map((text) => ({ id: text, text, style: "", color: "#0d9488" }));

const journeyData = (): SavedData => ({
  ...sampleData(),
  boards: [
    {
      id: "work",
      title: "Work",
      columns: [
        { id: "backlog", title: "Backlog", cards: [card(1, "Plan the summer sale")] },
        {
          id: "doing",
          title: "In progress",
          cards: [
            card(2, "Redesign the sign-up form", { priority: "high", tags: tags("uncommitted code"), tasks: [{ id: "t1", name: "Try it with a real email", finished: false }] }),
            card(3, "Warn about duplicate names"),
          ],
        },
      ],
    },
    {
      id: "archive",
      title: "Archive",
      columns: [
        {
          id: "done",
          title: "Done",
          cards: Array.from({ length: 8 }, (_, i) => card(10 + i, `Shipped ${i + 1}`, { tags: tags("on dev", ...(i % 2 ? ["on prod"] : [])) })),
        },
      ],
    },
  ],
  pins: [],
  lastCardNumber: 17,
});

test.use({ saved: journeyData() });

const cardNamed = async (page: Parameters<typeof savedData>[0], name: string) =>
  ((await savedData(page)) as SavedBoards).boards.flatMap((b) => b.columns.flatMap((c) => c.cards)).find((c) => c.name === name)!;

test("shows finished cards from every board, then the ones ahead", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "My journey" }).click();
  await expect(page.getByText("8 finished, 2 ahead")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Shipped/ })).toHaveCount(5);
  await page.getByRole("button", { name: "Show earlier work (3 more)" }).click();
  await expect(page.getByRole("button", { name: /^Shipped/ })).toHaveCount(8);
  await expect(page.getByText("Plan the summer sale")).toHaveCount(0);

  // The first card ahead is open, at the step its tag points to
  await expect(page.getByRole("heading", { name: "Redesign the sign-up form" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Commit: you are here" })).toBeVisible();

  await page.getByRole("button", { name: /^Shipped 7/ }).click();
  await expect(page.getByRole("heading", { name: "Shipped 7" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Release: to do" })).toBeVisible();
});

test("moves through the steps and keeps points of feedback", async ({ page }) => {
  await page.goto("/journey");
  await page.getByRole("button", { name: "Mark step done" }).click();
  await expect(page.getByRole("heading", { name: "Polish and feedback: you are here" })).toBeVisible();
  await page.getByLabel("Add a point of feedback or a finishing touch").fill("Align the buttons");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("checkbox", { name: "Align the buttons" }).check();
  await page.getByRole("checkbox", { name: "Try it with a real email" }).check();
  await expect.poll(async () => (await cardNamed(page, "Redesign the sign-up form")).journey?.points).toMatchObject([{ text: "Align the buttons", finished: true }]);
  await expect.poll(async () => (await cardNamed(page, "Redesign the sign-up form")).tasks).toMatchObject([{ finished: true }]);

  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Align the buttons" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Try it with a real email" })).toBeChecked();
  await page.getByRole("button", { name: "Remove “Align the buttons”" }).click();
  await expect(page.getByRole("checkbox", { name: "Align the buttons" })).toHaveCount(0);

  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Not needed", exact: true }).click();
  await page.getByRole("button", { name: "No release needed" }).click();
  await page.getByRole("button", { name: "Mark step done" }).click();
  await expect(page.getByText("9 finished, 1 ahead")).toBeVisible();
  await expect.poll(async () => (await cardNamed(page, "Redesign the sign-up form")).journey?.finishedAt).toBeTruthy();
  await expect(page.getByRole("button", { name: /^Redesign the sign-up form/ })).toContainText(/Finished · \w{3} \d+(,| at) \d+:\d\d/);

  await page.getByRole("button", { name: "Redesign the sign-up form" }).click();
  await expect(page.getByText(/^Finished: \w{3} \d+(,| at) \d+:\d\d/)).toBeVisible();
  await page.getByRole("button", { name: "Release: not needed" }).click();
  await page.getByRole("button", { name: "Use automatic" }).click();
  await expect(page.getByText("8 finished, 2 ahead")).toBeVisible();
});

test("reorders the cards ahead, and removes one with undo", async ({ page }) => {
  await page.goto("/journey");
  const ahead = page.getByRole("button", { name: /steps$/ });
  await expect(ahead.first()).toContainText("Redesign the sign-up form");
  await expect(page.getByRole("button", { name: "Move earlier" })).toBeDisabled();
  await page.getByRole("button", { name: "Move later" }).click();
  await expect(ahead.first()).toContainText("Warn about duplicate names");
  await expect(page.getByRole("button", { name: "Move later" })).toBeDisabled();

  await page.getByRole("button", { name: "Remove from journey" }).click();
  await expect(page.getByText("8 finished, 1 ahead")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("8 finished, 2 ahead")).toBeVisible();
});

test("moves a card past the next one shown while filtered", async ({ page }) => {
  await page.goto("/journey");
  await page.getByRole("button", { name: /^Warn about duplicate names/ }).click();
  await page.getByLabel("Search your journey").fill("duplicate names");
  await expect(page.getByRole("button", { name: "Move earlier" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Move later" })).toBeDisabled();
});

test("returns a step and a card to automatic", async ({ page }) => {
  await page.goto("/journey?card=2");
  await expect(page.getByRole("button", { name: "Use automatic" })).toHaveCount(0);
  await page.getByRole("button", { name: "Build: done" }).click();
  await page.getByRole("button", { name: "Reopen step" }).click();
  await expect(page.getByRole("button", { name: "Build: current step" })).toBeVisible();
  await page.getByRole("button", { name: "Use automatic" }).click();
  await expect(page.getByRole("button", { name: "Build: done" })).toBeVisible();
  await expect.poll(async () => (await cardNamed(page, "Redesign the sign-up form")).journey?.steps).toEqual({});

  await page.goto("/kanban/work?card=c1");
  const select = page.getByLabel("My journey", { exact: true });
  await expect(select.locator("option:checked")).toHaveText("Automatic: not on my journey");
  await select.selectOption("On my journey");
  await expect.poll(async () => (await cardNamed(page, "Plan the summer sale")).journey?.isOn).toBe(true);
  await select.selectOption("Automatic: not on my journey");
  await expect.poll(async () => (await cardNamed(page, "Plan the summer sale")).journey?.isOn).toBeUndefined();
});

test("filters by text and board", async ({ page }) => {
  await page.goto("/journey");
  await page.getByLabel("Search your journey").fill("on prod shipped");
  await expect(page.getByText("4 finished, 0 ahead")).toBeVisible();
  await page.getByLabel("Search your journey").fill("nothing like this");
  await expect(page.getByText("No cards on your journey match.")).toBeVisible();
  await page.getByLabel("Search your journey").fill("");
  await page.getByLabel("Board", { exact: true }).selectOption("Work");
  await expect(page.getByText("0 finished, 2 ahead")).toBeVisible();
});

test("puts a waiting card on the journey from its editor", async ({ page }) => {
  await page.goto("/kanban/work?card=c1");
  await page.getByLabel("My journey", { exact: true }).selectOption("On my journey");
  await expect.poll(async () => (await cardNamed(page, "Plan the summer sale")).journey?.isOn).toBe(true);
  await page.goto("/journey?card=1");
  await expect(page.getByRole("heading", { name: "Decide: you are here" })).toBeVisible();
  await page.getByRole("link", { name: "Open card" }).click();
  await expect(page).toHaveURL(/\/kanban\/work/);
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("gives a board its own environments and steps from its columns", async ({ page }) => {
  await page.goto("/kanban/work");
  await page.getByRole("button", { name: "Board options" }).click();
  await page.getByRole("menuitem", { name: "Journey steps and environments" }).click();
  const setup = page.getByRole("dialog", { name: "Journey of Work" });
  await setup.getByRole("button", { name: "Remove QA" }).click();
  await setup.getByRole("button", { name: "Remove Stage" }).click();
  await setup.getByRole("button", { name: "This board's columns" }).click();
  await expect(setup.getByLabel("Steps: name 1", { exact: true })).toHaveValue("In progress");
  await expect(setup.getByLabel("Steps: name 2", { exact: true })).toHaveValue("Release");
  await setup.getByLabel("Steps: name 1", { exact: true }).fill("Make it");
  await setup.getByRole("button", { name: "Save" }).click();
  await expect(setup).toHaveCount(0);
  await expect.poll(async () => JSON.stringify((await savedData(page)).boards)).toContain("Make it");

  await page.goto("/journey?card=3");
  await expect(page.getByRole("heading", { name: "Make it: you are here" })).toBeVisible();
  await page.getByRole("button", { name: "Mark step done" }).click();
  await expect(page.getByRole("heading", { name: "Release: you are here" })).toBeVisible();
  await expect(page.getByText("Not released yet")).toBeVisible();
  await expect(page.getByRole("list", { name: "Environments" }).getByRole("listitem")).toHaveCount(2);

  await page.getByRole("button", { name: "Dev: Mark deployed" }).click();
  await expect(page.getByText("Last deployed to Dev: today")).toBeVisible();
  await expect(page.getByText("Next: Production")).toBeVisible();

  await page.getByLabel("Board", { exact: true }).selectOption("Work");
  await page.getByLabel("Where it is released").selectOption("On Dev, not on Production");
  await expect(page.getByText("0 finished, 1 ahead")).toBeVisible();
  await page.getByLabel("Where it is released").selectOption("On Production");
  await expect(page.getByText("0 finished, 0 ahead")).toBeVisible();
});

test("records a deployment from the card, and takes it back", async ({ page }) => {
  await page.goto("/journey?card=3");
  await page.getByRole("button", { name: "Edit steps" }).click();
  const setup = page.getByRole("dialog", { name: "Journey of Work" });
  await setup.getByRole("button", { name: "Add environment" }).click();
  await page.keyboard.type("UAT");
  await setup.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => JSON.stringify((await savedData(page)).boards)).toContain("UAT");

  await page.goto("/kanban/work?card=c3");
  const editor = page.getByRole("dialog");
  await editor.getByRole("button", { name: "UAT: Mark deployed" }).click();
  await expect(editor.getByText("Last deployed to UAT: today")).toBeVisible();
  await expect.poll(async () => (await cardNamed(page, "Warn about duplicate names")).journey?.steps).toEqual({ uat: "done" });
  await editor.getByRole("button", { name: "UAT: Undo" }).click();
  await expect(editor.getByText("Not released yet")).toBeVisible();
});

test("goes back to the built-in steps", async ({ page }) => {
  await page.goto("/journey?card=3");
  const setup = page.getByRole("dialog", { name: "Journey of Work" });
  await page.getByRole("button", { name: "Edit steps" }).click();
  await expect(setup.getByRole("button", { name: "Use built-in steps" })).toHaveCount(0);
  await setup.getByRole("button", { name: "Simple", exact: true }).click();
  await setup.getByLabel("In progress", { exact: true }).selectOption("Check");
  await setup.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Check: you are here" })).toBeVisible();
  await page.getByRole("button", { name: "Edit steps" }).click();
  await setup.getByRole("button", { name: "Use built-in steps" }).click();
  await expect(page.getByRole("heading", { name: "Build: you are here" })).toBeVisible();
});

test("sets the finish date of an older card, and corrects it", async ({ page }) => {
  await page.goto("/journey?card=17");
  await expect(page.getByText("Finished: date not recorded")).toBeVisible();
  await page.getByRole("button", { name: "Set date" }).click();
  const field = page.getByLabel("Finished on");
  await expect(field).toBeFocused();
  await field.fill("2020-03-04T15:30");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/^Finished: Mar 4, 2020(,| at) 3:30 PM/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit date" })).toBeFocused();
  await expect.poll(async () => (await cardNamed(page, "Shipped 8")).journey?.finishedAt).toBe(new Date(2020, 2, 4, 15, 30).toISOString());

  // Leaving the field without saving changes nothing, and a card can't be finished in the future
  await page.getByRole("button", { name: "Edit date" }).click();
  await expect(field).toHaveValue("2020-03-04T15:30");
  await field.fill("2999-01-01T10:00");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(page.getByText(/^Finished: Mar 4, 2020/)).toBeVisible();
});

const listed = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });

test("opens at the work ahead, and keeps the open card in view", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 420 });
  await page.goto("/journey");
  await expect(page.getByRole("heading", { name: "Now and ahead" })).toBeInViewport();
  await expect(listed(page, "Redesign the sign-up form")).toBeInViewport();
  await page.getByRole("button", { name: /^Show earlier work/ }).click();
  await expect(listed(page, "Shipped 1")).toHaveCount(1);
  // The older cards are added above, so the ones that were in view still are
  await expect(listed(page, "Shipped 4")).toBeInViewport();
  await expect(listed(page, "Shipped 1")).not.toBeInViewport();

  // A link to an old card adds it to the list
  await page.goto("/journey?card=10");
  await expect(page.getByRole("heading", { name: "Shipped 1" })).toBeVisible();
  await expect(listed(page, "Shipped 1")).toBeInViewport();
});

test("undoes a finished step, and a double click finishes only one", async ({ page }) => {
  await page.goto("/journey?card=3");
  await expect(page.getByText("The card is here because it is in “In progress”.")).toBeVisible();
  await page.getByRole("button", { name: "Mark step done" }).dblclick();
  await expect(page.getByRole("heading", { name: "Commit: you are here" })).toBeVisible();
  await page.getByRole("button", { name: "Build: done" }).click();
  await expect(page.getByText("You set this step yourself.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("heading", { name: "Build: you are here" })).toBeVisible();
});

test("edits a point, and brings back a removed one", async ({ page }) => {
  await page.goto("/journey?card=3");
  await page.getByLabel("Add a task to this step").fill("Chek the names");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Edit “Chek the names”" }).click();
  await page.getByLabel("Task", { exact: true }).fill("Check the names");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Remove “Check the names”" }).click();
  await expect(page.getByRole("checkbox", { name: "Check the names" })).toHaveCount(0);
  await expect(page.getByLabel("Add a task to this step")).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("checkbox", { name: "Check the names" })).toBeVisible();
});

test("reorders by dragging, with the keyboard and to the top", async ({ page }) => {
  await page.goto("/journey");
  const ahead = page.getByRole("button", { name: /steps$/ });
  const [first, second] = [(await ahead.nth(0).boundingBox())!, (await ahead.nth(1).boundingBox())!];
  await page.mouse.move(first.x + 60, first.y + 15);
  await page.mouse.down();
  await page.mouse.move(first.x + 60, first.y + 40, { steps: 5 });
  await page.mouse.move(first.x + 60, second.y + second.height + 10, { steps: 15 });
  await page.mouse.up();
  await expect(ahead.first()).toContainText("Warn about duplicate names");
  await expect.poll(async () => (await cardNamed(page, "Warn about duplicate names")).journey).toMatchObject({ position: 0 });

  await ahead.first().focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(ahead.first()).toContainText("Redesign the sign-up form");
  await expect(ahead.nth(1)).toBeFocused();
  const toTop = page.getByRole("button", { name: "Move to top" });
  await toTop.focus();
  await page.keyboard.press("Enter");
  await expect(toTop).toBeDisabled();
  await expect(toTop).toBeFocused();
  await expect(ahead.first()).toContainText("Warn about duplicate names");
});

test("says when a linked card is not on the journey, and adds it", async ({ page }) => {
  await page.goto("/journey?card=1");
  await expect(page.getByText("“Plan the summer sale” is not on your journey")).toBeVisible();
  await page.getByRole("button", { name: "Add to my journey" }).click();
  await expect(page.getByRole("heading", { name: "Decide: you are here" })).toBeVisible();
  await page.goto("/journey?card=999");
  await expect(page.getByText("There is no card #999")).toBeVisible();
});

test("goes from a card to its journey, past the filters, which stay until then", async ({ page }) => {
  await page.goto("/journey");
  await page.getByLabel("Search your journey").fill("#11");
  await expect(page.getByRole("heading", { name: "Shipped 2" })).toBeVisible();
  await page.getByRole("link", { name: "Home" }).click();
  await page.getByRole("link", { name: "My journey" }).click();
  await expect(page.getByLabel("Search your journey")).toHaveValue("#11");

  await page.getByRole("navigation").getByRole("link", { name: "Work" }).click();
  await page.getByText("Warn about duplicate names").click();
  await page.getByRole("link", { name: "Show on my journey: Build, 1 of 7 steps" }).click();
  await expect(page.getByRole("heading", { name: "Warn about duplicate names" })).toBeVisible();
  await expect(page.getByLabel("Search your journey")).toHaveValue("");
});

test("clears filters that match nothing", async ({ page }) => {
  await page.goto("/journey");
  await page.getByLabel("Search your journey").fill("nothing like this");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("8 finished, 2 ahead")).toBeVisible();
});

test("shows the list or the card in a narrow window, with the current step in view", async ({ page }) => {
  await page.setViewportSize({ width: 620, height: 700 });
  await page.goto("/journey");
  await expect(page.getByRole("button", { name: "Mark step done" })).toBeHidden();
  await listed(page, "Redesign the sign-up form").click();
  await expect(page.getByRole("button", { name: "Back to the list" })).toBeFocused();
  await expect(listed(page, "Warn about duplicate names")).toBeHidden();
  await page.getByRole("button", { name: "Confirm: to do" }).click();
  await expect(page.getByRole("button", { name: "Confirm: to do" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(listed(page, "Redesign the sign-up form")).toBeFocused();
});

test.describe("with agent access on", () => {
  test.use({ saved: { ...journeyData(), agentAccessEnabled: true } });

  test("shows a deployment an agent records, and gives the agent my feedback", async ({ page }) => {
    await page.goto("/journey?card=3");
    await page.getByLabel("Add a task to this step").fill("Check the names");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    const read = await agentRequest(page, "kanri_get_card", { cardNumber: 3 });
    expect(read.structuredContent).toMatchObject({ card: { journey: { currentStep: "build", feedback: [{ step: "build", text: "Check the names", finished: false }] } } });

    const recorded = await agentRequest(page, "kanri_record_deployment", { cardNumber: 3, environment: "Stage" }, "claude-code");
    expect(recorded.isError).toBeFalsy();
    await expect(listed(page, "Warn about duplicate names")).toContainText("on Stage");
    await page.getByRole("button", { name: /^Release/ }).click();
    await expect(page.getByText(/^Last deployed to Stage: /)).toBeVisible();
    expect((await cardNamed(page, "Warn about duplicate names")).journey).toMatchObject({ steps: { stage: "done" } });
  });
});

test.describe("without cards on it", () => {
  test.use({ saved: { boards: [], pins: [], lastCardNumber: 0 } });
  test("says how cards get there", async ({ page }) => {
    await page.goto("/journey");
    await expect(page.getByText("No cards on your journey yet")).toBeVisible();
  });
});
