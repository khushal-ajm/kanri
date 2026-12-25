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

import { expect, sampleData, savedData, test, type SavedData } from "./fixtures";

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
  await expect(page.getByRole("button", { name: "Production: to do" })).toBeVisible();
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

  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Not needed", exact: true }).click();
  await page.getByRole("button", { name: "Mark step done" }).click();
  await expect(page.getByText("9 finished, 1 ahead")).toBeVisible();
  await expect.poll(async () => (await cardNamed(page, "Redesign the sign-up form")).journey?.finishedAt).toBeTruthy();

  await page.getByRole("button", { name: "Redesign the sign-up form" }).click();
  await page.getByRole("button", { name: "QA: not needed" }).click();
  await page.getByRole("button", { name: "Reopen step" }).click();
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

test.describe("without cards on it", () => {
  test.use({ saved: { boards: [], pins: [], lastCardNumber: 0 } });
  test("says how cards get there", async ({ page }) => {
    await page.goto("/journey");
    await expect(page.getByText("No cards on your journey yet")).toBeVisible();
  });
});
