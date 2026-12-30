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

import { agentRequest, expect, savedData, test } from "./fixtures";

type SavedCard = { number?: number; comments?: { author: string; agentName?: string; text: string; editedAt?: string }[] };
const savedComments = async (page: Parameters<typeof savedData>[0]) => {
  const boards = (await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[];
  return boards[0]!.columns.flatMap((column) => column.cards).find((card) => card.number === 1)?.comments ?? [];
};

test.use({
  saved: {
    boards: [
      {
        id: "launch",
        title: "Launch",
        createdAt: "2026-11-01T09:00:00.000Z",
        globalTags: [],
        columns: [
          {
            id: "todo",
            title: "Backlog",
            cards: [
              {
                id: "c1",
                number: 1,
                name: "Pricing",
                tasks: [],
                tags: [],
                comments: [
                  { id: "m1", author: "agent", agentName: "cursor-vscode", text: "Which **currency**?", createdAt: "2026-12-10T09:00:00.000Z" },
                ],
              },
              { id: "c2", number: 2, name: "Quiet card", tasks: [], tags: [] },
            ],
          },
        ],
      },
    ],
    pins: [],
    lastCardNumber: 2,
    agentAccessEnabled: true,
  },
});

test("an agent's comment shows up in the open card editor, named by its client, and on the board count", async ({ page }) => {
  await page.goto("/kanban/launch");
  const card = page.getByRole("group", { name: "Pricing" });
  await expect(card.getByRole("img", { name: "1 comment" })).toBeVisible();
  await expect(page.getByRole("group", { name: "Quiet card" }).getByRole("img", { name: /comment/ })).toHaveCount(0);

  await card.getByText("Pricing").click();
  const comments = page.getByRole("dialog").getByRole("region", { name: "Comments" });
  const first = comments.getByRole("article").first();
  await expect(first).toContainText("Cursor");
  // Markdown is rendered
  await expect(first.locator("strong")).toHaveText("currency");

  const added = await agentRequest(page, "kanri_add_comment", { cardNumber: 1, text: "Tests pass: `42`" }, "claude-code");
  expect(added.isError).toBeFalsy();
  const second = comments.getByRole("article").nth(1);
  await expect(second).toContainText("Claude Code");
  await expect(second.locator("code")).toHaveText("42");

  await page.keyboard.press("Escape");
  await expect(card.getByRole("img", { name: "2 comments" })).toBeVisible();
});

test("I add, edit and delete my own comments; raw HTML stays text", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Quiet card" }).getByText("Quiet card").click();
  const comments = page.getByRole("dialog").getByRole("region", { name: "Comments" });

  await comments.getByRole("textbox", { name: "Add a comment" }).fill('USD, see <img src=x onerror="window.pwned=1"> *above*');
  await comments.getByRole("button", { name: "Comment", exact: true }).click();
  const mine = comments.getByRole("article");
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("You");
  await expect(mine).toContainText('<img src=x onerror="window.pwned=1">');
  await expect(mine.locator("img")).toHaveCount(0);
  await expect(mine.locator("em")).toHaveText("above");
  await expect(comments.getByRole("textbox", { name: "Add a comment" })).toHaveValue("");

  await mine.getByRole("button", { name: "Edit comment" }).click();
  await mine.getByRole("textbox", { name: "Edit comment" }).fill("USD only");
  await mine.getByRole("button", { name: "Save" }).click();
  await expect(mine).toContainText("USD only");
  await expect(mine).toContainText("edited");
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[];
      return boards[0]!.columns[0]!.cards[1]!.comments?.map(({ author, text, editedAt }) => ({ author, text, edited: !!editedAt }));
    })
    .toEqual([{ author: "user", text: "USD only", edited: true }]);

  // Deleting can be undone, so it doesn't ask
  const undo = page.getByRole("status").getByRole("button", { name: "Undo" });
  await mine.getByRole("button", { name: "Delete comment" }).click();
  await expect(mine).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Deleted the comment");
  await undo.click();
  await expect(mine).toContainText("USD only");

  await mine.getByRole("button", { name: "Delete comment" }).click();
  await expect(comments.getByRole("article")).toHaveCount(0);
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[];
      return boards[0]!.columns[0]!.cards[1]!.comments;
    })
    .toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { pwned?: number }).pwned)).toBeUndefined();
});

test("an agent's comment can be deleted by me, and keeps its author when I don't touch it", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Pricing" }).getByText("Pricing").click();
  const comments = page.getByRole("dialog").getByRole("region", { name: "Comments" });

  await comments.getByRole("textbox", { name: "Add a comment" }).fill("EUR");
  await comments.getByRole("textbox", { name: "Add a comment" }).press("ControlOrMeta+Enter");
  await expect(comments.getByRole("article")).toHaveCount(2);
  await expect.poll(() => savedComments(page)).toEqual([
    expect.objectContaining({ author: "agent", agentName: "cursor-vscode", text: "Which **currency**?" }),
    expect.objectContaining({ author: "user", text: "EUR" }),
  ]);

  await comments.getByRole("article").first().getByRole("button", { name: "Delete comment" }).click();
  await expect.poll(() => savedComments(page)).toEqual([expect.objectContaining({ author: "user", text: "EUR" })]);
});

test("I undo a deletion from the keyboard, though the message is outside the dialog", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Pricing" }).focus();
  await page.keyboard.press("Enter");
  const editor = page.getByRole("dialog");
  const comment = editor.getByRole("article");
  const undo = page.getByRole("status").getByRole("button", { name: "Undo" });
  const deleteIt = async () => {
    await comment.getByRole("button", { name: "Delete comment" }).focus();
    await page.keyboard.press("Enter");
    await expect(comment).toHaveCount(0);
  };
  await deleteIt();
  await expect(undo).toHaveAttribute("aria-keyshortcuts", "Meta+Z");
  await expect(undo).toContainText("⌘Z");
  await page.keyboard.press("Meta+z");
  await expect(comment).toHaveCount(1);
  await expect(undo).toHaveCount(0);
  await expect(editor).toBeVisible();

  // In a field it is the field's own
  await deleteIt();
  for (const field of ["Add a comment", "Description", "Card name"]) {
    await editor.getByRole("textbox", { name: field }).click();
    await page.keyboard.type("x");
    await page.keyboard.press("Meta+z");
    await expect(undo).toBeVisible();
    await expect(comment).toHaveCount(0);
  }
});

test.describe("on Windows", () => {
  test.use({ platform: "windows" });

  test("Undo is on Ctrl+Z", async ({ page }) => {
    await page.goto("/kanban/launch");
    await page.getByRole("group", { name: "Pricing" }).getByText("Pricing").click();
    const comment = page.getByRole("dialog").getByRole("article");
    await comment.getByRole("button", { name: "Delete comment" }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toHaveAttribute("aria-keyshortcuts", "Control+Z");
    await expect(page.getByRole("button", { name: "Undo" })).toContainText("Ctrl+Z");
    await page.keyboard.press("Control+z");
    await expect(comment).toHaveCount(1);
  });
});

test.describe("in a language whose code Kanri writes its own way", () => {
  test.use({
    saved: {
      boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{
        id: "c1", number: 1, name: "Pricing", comments: [{ id: "m1", author: "user", text: "Olá", createdAt: "2026-12-10T09:00:00.000Z" }],
      }] }] }],
      pins: [],
      lastCardNumber: 1,
      locale: "pt_br",
    },
  });

  test("comments show their dates in it", async ({ page }) => {
    await page.goto("/kanban/launch");
    await page.getByRole("group", { name: "Pricing" }).getByText("Pricing").click();
    const comment = page.getByRole("dialog").getByRole("article");
    await expect(comment).toContainText("Olá");
    await expect(comment.locator("time")).toContainText("de dez. de 2026");
  });
});
