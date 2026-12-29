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

test("loading does not change saved boards or pins", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("link", { name: "Product Launch" })).toBeVisible();
  await page.waitForTimeout(400); // autosave waits 100ms
  const { boards, pins, lastCardNumber } = await savedData(page);
  expect({ boards, pins, lastCardNumber }).toEqual(sampleData());
});

const boardTitles = async (page: Page) =>
  ((await savedData(page)).boards as { title: string }[]).map((board) => board.title);

const createBoard = async (page: Page, name: string) => {
  await page.getByRole("navigation").getByRole("button", { name: /new board|neues board/i }).click();
  await page.locator("[role=dialog] [data-autofocus]").fill(name);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name })).toBeVisible();
};

for (const failing of ["plugin:autostart|is_enabled", "locale", "activeTheme", "lastInstalledVersion"]) {
  test.describe(`when reading ${failing} fails`, () => {
    test.use({ failing: [failing] });

    test("new boards are still saved", async ({ page }) => {
      await page.goto("/settings");
      await createBoard(page, "Trip to Lisbon");
      await expect.poll(() => boardTitles(page)).toContain("Trip to Lisbon");
    });
  });
}

test.describe("when autostart fails and other settings are saved", () => {
  test.use({ failing: ["plugin:autostart|is_enabled"], saved: { ...sampleData(), locale: "de" } });

  test("the saved language is used", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Einstellungen");
  });
});

for (const failing of ["boards", "pins"]) {
  test.describe(`when reading ${failing} fails`, () => {
    test.use({ failing: [failing] });

    test("a message replaces the app and saved boards are left alone", async ({ page }) => {
      await page.goto("/");
      const alert = page.getByRole("alert");
      await expect(alert).toContainText("Your boards could not be loaded");
      await expect(page.getByRole("button", { name: /new board/i })).toHaveCount(0);
      await expect(page.getByRole("navigation")).toHaveCount(0);

      await untilReloaded(page, () => alert.getByRole("button", { name: "Try again" }).click());
      await expect(alert).toBeVisible();

      await page.waitForTimeout(400); // autosave waits 100ms
      const { boards, pins } = await savedData(page);
      const { boards: sampleBoards, pins: samplePins } = sampleData();
      expect({ boards, pins }).toEqual({ boards: sampleBoards, pins: samplePins });
    });
  });
}

for (const { source, button, files } of [
  {
    source: "Kanri",
    button: "Kanri",
    files: { "/tmp/Imported.json": JSON.stringify({ id: "imported", title: "Imported", columns: [] }) },
  },
  {
    source: "GitHub",
    button: /github/i,
    files: { "/tmp/Imported.tsv": "Title\tURL\tAssignees\tStatus\tLabels\nFix it\thttps://example.com\t\tTodo\tbug" },
  },
]) {
  test.describe(`importing a ${source} board`, () => {
    test.use({ files });

    test("keeps the imported board after the next save", async ({ page }) => {
      await page.goto("/import");
      await untilReloaded(page, () => page.getByRole("button", { name: button }).first().click());
      await expect(page.getByRole("navigation").getByRole("link", { name: "Imported" })).toBeVisible();

      await createBoard(page, "Trip to Lisbon");
      await expect.poll(() => boardTitles(page)).toEqual([
        "Product Launch", "Reading List", "Home Renovation", "Imported", "Trip to Lisbon",
      ]);
    });
  });
}

/** Sample data with the card and board fields that imports used to drop. */
const dataWithEveryField = () => {
  const data = sampleData();
  const [launch] = data.boards as { columns: { cards: Record<string, unknown>[] }[] }[];
  Object.assign(launch!.columns[0]!.cards[0]!, {
    dueDate: "2026-12-24T09:00:00.000Z",
    isDueDateCounterRelative: true,
    isDueDateCompleted: true,
    type: "story",
    priority: "high",
    tags: [{ id: "tag", text: "Copy", color: null }],
    comments: [
      { id: "m1", author: "agent", agentName: "claude-code", text: "Draft is **ready**", createdAt: "2026-12-11T09:00:00.000Z" },
      { id: "m2", author: "user", text: "Thanks", createdAt: "2026-12-12T09:00:00.000Z", editedAt: "2026-12-12T10:00:00.000Z" },
    ],
    attachments: [
      { id: "a1", kind: "link", name: "Plan", url: "https://example.com", commentId: "m1", addedBy: "agent", agentName: "claude-code", createdAt: "2026-12-11T09:00:00.000Z" },
      { id: "a2", kind: "file", name: "Shot", fileId: "s".repeat(24), fileName: "shot.png", size: 4, sha256: "ab", addedBy: "user", createdAt: "2026-12-11T09:00:00.000Z" },
    ],
    coverId: "a2",
  });
  return data;
};

test.describe("exporting all data and importing it again", () => {
  test.use({ saved: dataWithEveryField() });

  test("restores the same boards, with fresh card numbers", async ({ page }) => {
    await page.goto("/import");
    await page.getByRole("button", { name: "Export all data" }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("tauri-stub-written"))).not.toBeNull();

    await createBoard(page, "Trip to Lisbon");
    await expect.poll(() => boardTitles(page)).toContain("Trip to Lisbon");

    await page.goto("/import");
    await untilReloaded(page, () => page.getByRole("button", { name: "From Kanri" }).nth(1).click());
    await expect(page.getByRole("navigation").getByRole("link", { name: "Product Launch" })).toBeVisible();
    await page.waitForTimeout(400); // autosave waits 100ms
    // Imported cards are always renumbered, after the highest number handed out so far
    const expected = dataWithEveryField().boards as { columns: { cards: { number?: number }[] }[] }[];
    for (const card of expected[0]!.columns.flatMap((c) => c.cards)) card.number! += 3;
    const saved = await savedData(page);
    expect(saved.boards).toEqual(expected);
    expect(saved.lastCardNumber).toBe(6);
  });
});

test.describe("importing a single Kanri board", () => {
  const imported = {
    id: "imported",
    title: "Imported",
    createdAt: "2026-10-01T09:00:00.000Z",
    lastEdited: "2026-10-02T09:00:00.000Z",
    columns: [{
      id: "todo",
      title: "Todo",
      cards: [{ id: "c", name: "Card", dueDate: "2026-12-24T09:00:00.000Z", isDueDateCounterRelative: true, isDueDateCompleted: true }],
    }],
  };
  test.use({ files: { "/tmp/Imported.json": JSON.stringify(imported) } });

  test("keeps every board and card field", async ({ page }) => {
    await page.goto("/import");
    await untilReloaded(page, () => page.getByRole("button", { name: "From Kanri" }).first().click());
    await expect(page.getByRole("navigation").getByRole("link", { name: "Imported" })).toBeVisible();
    await page.waitForTimeout(400); // autosave waits 100ms
    const boards = (await savedData(page)).boards as { id: string }[];
    const expected = structuredClone(imported);
    Object.assign(expected.columns[0]!.cards[0]!, { number: 4 }); // after the 3 sample cards
    expect(boards.find((board) => board.id === "imported")).toEqual(expected);
  });
});

test.describe("importing all data", () => {
  test.use({ saved: { ...sampleData(), agentAccessEnabled: true } });

  test("never switches agent access on", async ({ page }) => {
    await page.goto("/import");
    await page.getByRole("button", { name: "Export all data" }).click();
    const exported = () =>
      page.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem("tauri-stub-written") ?? "{}")["/tmp/export.json"] ?? "{}"));
    await expect.poll(async () => (await exported()).agentAccessEnabled).toBe(true);

    await page.goto("/settings");
    const agentAccess = page.getByRole("switch", { name: "Agent access" });
    await agentAccess.click();
    await expect(agentAccess).not.toBeChecked();

    await page.goto("/import");
    await untilReloaded(page, () => page.getByRole("button", { name: "From Kanri" }).nth(1).click());
    await expect(page.getByRole("navigation").getByRole("link", { name: "Product Launch" })).toBeVisible();
    expect((await savedData(page)).agentAccessEnabled).toBe(false);
    await page.goto("/settings");
    await expect(page.getByRole("switch", { name: "Agent access" })).not.toBeChecked();
  });
});
