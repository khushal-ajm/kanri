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

import { agentRequest, emittedEvents, expect, sampleData, test } from "./fixtures";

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

test.describe("when the boards cannot be read", () => {
  test.use({ saved: withAgentAccess, failing: ["boards"] });

  test("every agent request is refused", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("alert")).toBeVisible();
    expect((await agentRequest(page, "kanri_list_boards")).content[0]?.text).toMatch(/failed to load your boards/);
  });
});
