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

// Card links: blocked by and parent card, edited in the card editor, shown on
// the board, and kept through export and import.

import type { Page } from "@playwright/test";
import { agentRequest, expect, sampleData, savedData, test } from "./fixtures";

type SavedCard = { number?: number; name: string; blockedBy?: number[]; parent?: number };
const savedCard = async (page: Page, number: number) =>
  ((await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[])
    .flatMap((b) => b.columns.flatMap((c) => c.cards))
    .find((card) => card.number === number);

const openCard = async (page: Page, name: string) => {
  await page.getByRole("group", { name }).click();
  await expect(page.getByRole("dialog").getByLabel("Card name")).toHaveValue(name);
  return page.getByRole("dialog");
};

test.use({ saved: { ...sampleData(), agentAccessEnabled: true } });

test("I add and remove a blocking card in the editor, and click through to it", async ({ page }) => {
  await page.goto("/kanban/launch");
  const editor = await openCard(page, "Fix import crash");

  const add = editor.getByLabel("Add a blocking card by number");
  await add.fill("#2");
  await add.press("Enter");
  const blockers = editor.getByRole("list", { name: "Blocked by" });
  await expect(blockers.getByRole("button", { name: "#2 Explore offline sync" })).toBeVisible();
  await expect.poll(async () => (await savedCard(page, 3))?.blockedBy).toEqual([2]);

  // A link that breaks a rule is refused, with the reason
  await add.fill("3");
  await add.press("Enter");
  await expect(editor.getByRole("alert")).toContainText("itself");

  await blockers.getByRole("button", { name: "Remove link to #2" }).click();
  await expect.poll(async () => (await savedCard(page, 3))?.blockedBy).toBeUndefined();

  await add.fill("2");
  await add.press("Enter");
  await blockers.getByRole("button", { name: "#2 Explore offline sync" }).click();
  await expect(editor.getByLabel("Card name")).toHaveValue("Explore offline sync");
});

test("a parent lists its children with their columns, and linked cards show a marker on the board", async ({ page }) => {
  await page.goto("/kanban/launch");
  const editor = await openCard(page, "Fix import crash");
  const parent = editor.getByLabel("Set the parent card by number");
  await parent.fill("1");
  await parent.press("Enter");
  await expect(editor.getByRole("list", { name: "Parent card" }).getByRole("button", { name: "#1 Write pricing page copy" })).toBeVisible();
  await expect.poll(async () => (await savedCard(page, 3))?.parent).toBe(1);

  // An agent links another card
  const read = await agentRequest(page, "kanri_get_card", { cardNumber: 2 });
  const update = await agentRequest(page, "kanri_update_card", {
    cardNumber: 2, version: read.structuredContent!.version, parent: 1, blockedBy: [3],
  });
  expect(update.isError, update.content[0]?.text).toBeFalsy();

  await editor.getByRole("button", { name: "#1 Write pricing page copy" }).click();
  await expect(editor.getByLabel("Card name")).toHaveValue("Write pricing page copy");
  const children = editor.getByRole("list", { name: "Child cards" });
  await expect(children.getByRole("listitem")).toHaveText([/#2 Explore offline sync\s*Backlog/, /#3 Fix import crash\s*In Progress/]);
  await page.keyboard.press("Escape");

  const explore = page.getByRole("group", { name: "Explore offline sync" });
  await expect(explore.getByLabel("Blocked by 1 card")).toBeVisible();
  await expect(explore.getByLabel("Child of #1")).toBeVisible();
  await expect(page.getByRole("group", { name: "Write pricing page copy" }).getByLabel(/Blocked by|Child of/)).toHaveCount(0);
});

test("a link to a card on another board names that board and opens it there", async ({ page }) => {
  await page.goto("/kanban/launch");
  const created = await agentRequest(page, "kanri_create_board", { title: "Ops", columns: ["Inbox"] });
  const ops = (created.structuredContent as { board: { id: string; columns: { id: string }[] } }).board;
  const card = await agentRequest(page, "kanri_create_card", { boardId: ops.id, columnId: ops.columns[0]!.id, name: "Rotate keys" });
  expect(card.isError, card.content[0]?.text).toBeFalsy();
  const read = await agentRequest(page, "kanri_get_card", { cardNumber: 3 });
  await agentRequest(page, "kanri_update_card", { cardNumber: 3, version: read.structuredContent!.version, blockedBy: [4] });

  const editor = await openCard(page, "Fix import crash");
  const blockers = editor.getByRole("list", { name: "Blocked by" });
  await expect(blockers.getByRole("listitem")).toHaveText(/#4 Rotate keys\s*Ops · Inbox/);
  await blockers.getByRole("button", { name: "#4 Rotate keys" }).click();
  await expect(page).toHaveURL(new RegExp(`/kanban/${ops.id}`));
  await expect(editor.getByLabel("Card name")).toHaveValue("Rotate keys");
});

test.describe("exporting and importing all data", () => {
  const linked = () => {
    const data = sampleData();
    const [launch] = data.boards as { columns: { cards: Record<string, unknown>[] }[] }[];
    Object.assign(launch!.columns[0]!.cards[1]!, { parent: 1, blockedBy: [3, 40] });
    return data;
  };
  test.use({ saved: linked() });

  test("keeps links, following the cards' new numbers", async ({ page }) => {
    await page.goto("/import");
    await page.getByRole("button", { name: "Export all data" }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("tauri-stub-written"))).not.toBeNull();

    const reloaded = page.waitForEvent("load");
    await page.getByRole("button", { name: "From Kanri" }).nth(1).click();
    await reloaded;
    await expect(page.getByRole("navigation").getByRole("link", { name: "Product Launch" })).toBeVisible();
    // #40, deleted before the export, stays a link to a deleted card. The counter saved
    // says 3, so cards 1 to 3 come back after the link, as 41 to 43, and never take its number
    await expect.poll(async () => (await savedData(page)).lastCardNumber).toBe(43);
    expect(await savedCard(page, 42)).toMatchObject({ name: "Explore offline sync", parent: 41, blockedBy: [43, 40] });
  });
});
