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

import { agentRequest, emittedEvents, expect, sampleData, savedData, test, type SavedData } from "./fixtures";

const withAgentAccess = { ...sampleData(), agentAccessEnabled: true };

test.describe("with agent access on", () => {
  test.use({ saved: withAgentAccess });

  test("an agent can list the boards", async ({ page }) => {
    await page.goto("/");
    const result = await agentRequest(page, "kanri_list_boards");
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({
      boards: [
        {
          id: "launch",
          title: "Product Launch",
          cardCount: 3,
          columns: [
            { id: "todo", title: "Backlog", cardCount: 2 },
            { id: "doing", title: "In Progress", cardCount: 1 },
          ],
        },
        { id: "reading", title: "Reading List", cardCount: 0, columns: [] },
        { id: "home", title: "Home Renovation", cardCount: 0, columns: [] },
      ],
    });
  });

  test("an agent can read a board, find a card and read it in full", async ({ page }) => {
    await page.goto("/");
    const board = await agentRequest(page, "kanri_get_board", { boardId: "launch" });
    expect(board.structuredContent).toMatchObject({
      board: { id: "launch", title: "Product Launch" },
      columns: [
        { id: "todo", title: "Backlog", cards: [{ number: 1, name: "Write pricing page copy" }, { number: 2 }] },
        { id: "doing", title: "In Progress", cards: [{ number: 3, name: "Fix import crash", isDivider: false }] },
      ],
    });

    const found = await agentRequest(page, "kanri_search_cards", { text: "import" });
    expect(found.structuredContent).toMatchObject({ total: 1, cards: [{ number: 3, column: { title: "In Progress" } }], nextCursor: null });

    const card = await agentRequest(page, "kanri_get_card", { cardNumber: 3 });
    expect(card.isError).toBeFalsy();
    expect(card.structuredContent).toMatchObject({
      card: { number: 3, name: "Fix import crash", description: "", subtasks: [], tags: [] },
      board: { id: "launch", title: "Product Launch" },
      column: { id: "doing", title: "In Progress" },
      version: expect.any(String),
    });
  });

  test("a card an agent creates appears on the open board, numbered and formatted like mine", async ({ page }) => {
    await page.goto("/kanban/launch");
    const backlog = page.getByRole("region", { name: "Backlog" });
    await expect(backlog.getByRole("group", { name: "Write pricing page copy" })).toBeVisible();

    const result = await agentRequest(page, "kanri_create_card", {
      boardId: "launch",
      columnId: "todo",
      name: "Agent card",
      cardType: "bug",
      description: "Some **bold** notes",
    });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ cardNumber: 4, card: { name: "Agent card", cardType: "bug" } });

    const card = backlog.getByRole("group", { name: "Agent card" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("#4");
    await card.getByText("Agent card").click();
    await expect(page.getByRole("dialog").locator("strong", { hasText: "bold" })).toBeVisible();
  });

  test("a board an agent creates appears straight away, with the default columns", async ({ page }) => {
    await page.goto("/");
    const result = await agentRequest(page, "kanri_create_board", { title: "Agent board" });
    expect(result.isError, result.content[0]?.text).toBeFalsy();
    const { board } = result.structuredContent as { board: { id: string } };

    await expect(page.getByText("Agent board").first()).toBeVisible();
    await page.goto(`/kanban/${board.id}`);
    for (const title of ["Backlog", "Todo", "Work in progress", "Done"]) {
      await expect(page.getByRole("region", { name: title })).toBeVisible();
    }
  });

  test("Kanri's relay is told when agent access is switched off and on", async ({ page }) => {
    await page.goto("/settings");
    const access = async () => (await emittedEvents(page)).filter((e) => e.event === "agent://access").at(-1)?.payload;
    await expect.poll(access).toEqual({ enabled: true });

    await page.getByRole("switch", { name: "Agent access" }).click();
    await expect.poll(access).toEqual({ enabled: false });
    expect(await agentRequest(page, "kanri_list_boards")).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Agent access is turned off in Kanri's Settings." }],
    });
  });
});

test.describe("with a formatted description", () => {
  const described: SavedData = structuredClone(withAgentAccess);
  (described.boards as { columns: { cards: { description?: string }[] }[] }[])[0]!.columns[0]!.cards[0]!.description =
    "<h2>Plan</h2><p>Use <strong>short</strong> lines</p><ul><li><p>Pricing tiers</p></li></ul>";
  test.use({ saved: described });

  test("an agent reads a card's description as Markdown and can search it", async ({ page }) => {
    await page.goto("/");
    const card = await agentRequest(page, "kanri_get_card", { cardNumber: 1 });
    expect(card.structuredContent).toMatchObject({ card: { description: "## Plan\n\nUse **short** lines\n\n- Pricing tiers" } });
    const found = await agentRequest(page, "kanri_search_cards", { text: "pricing tiers" });
    expect(found.structuredContent).toMatchObject({ total: 1, cards: [{ number: 1 }] });
  });

  test("the open description editor shows an agent's change, and my next edit keeps it", async ({ page }) => {
    await page.goto("/kanban/launch");
    await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
    const description = page.getByRole("dialog").getByRole("textbox", { name: "Description" });
    await description.click(); // in the editor, but not typing

    const { structuredContent: read } = await agentRequest(page, "kanri_get_card", { cardNumber: 1 });
    const set = await agentRequest(page, "kanri_set_description", {
      cardNumber: 1,
      version: (read as { version: string }).version,
      mode: "append",
      markdown: "Agent notes",
    });
    expect(set.isError).toBeFalsy();
    await expect(description).toContainText("Agent notes");

    await description.getByText("Agent notes").click();
    await page.keyboard.press("End");
    await page.keyboard.type(" and mine");
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    const saved = async () =>
      ((await savedData(page)).boards as { columns: { cards: { description?: string }[] }[] }[])[0]!.columns[0]!.cards[0]!
        .description;
    await expect
      .poll(saved)
      .toBe("<h2>Plan</h2><p>Use <strong>short</strong> lines</p><ul><li><p>Pricing tiers</p></li></ul><p>Agent notes and mine</p>");
  });
});

test.describe("when the boards cannot be read", () => {
  test.use({ saved: withAgentAccess, failing: ["boards"] });

  test("every agent request is refused", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("alert")).toBeVisible();
    expect((await agentRequest(page, "kanri_list_boards")).content[0]?.text).toMatch(/failed to load your boards/);
  });
});
