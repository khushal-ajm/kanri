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

import { agentRequest, expect, test } from "./fixtures";

const tags = [
  { id: "bug", text: "Bug", color: "#dc2626" },
  { id: "backend", text: "Backend", color: "#0d9488" },
];

test.use({
  saved: {
    boards: [
      {
        id: "launch",
        title: "Launch",
        createdAt: "2026-11-01T09:00:00.000Z",
        globalTags: tags,
        columns: [
          {
            id: "todo",
            title: "Backlog",
            cards: [
              {
                id: "c1",
                number: 1,
                name: "Pricing",
                tasks: [
                  { id: "s1", name: "Draft", finished: true },
                  { id: "s2", name: "Review", finished: false },
                ],
                tags: [tags[0]],
              },
            ],
          },
        ],
      },
    ],
    pins: [],
    lastCardNumber: 1,
    agentAccessEnabled: true,
  },
});

const version = async (page: Parameters<typeof agentRequest>[0]) =>
  ((await agentRequest(page, "kanri_get_card", { cardNumber: 1 })).structuredContent as { version: string }).version;

test("an agent's subtask and tag changes show up in the open card editor", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Pricing" }).getByText("Pricing").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("1 of 2 subtasks")).toBeVisible();

  const added = await agentRequest(page, "kanri_add_subtask", { cardNumber: 1, version: await version(page), name: "Ship" });
  expect(added.isError).toBeFalsy();
  await expect(dialog.getByRole("checkbox", { name: "Ship" })).not.toBeChecked();
  await expect(dialog.getByText("1 of 3 subtasks")).toBeVisible();

  await agentRequest(page, "kanri_update_subtask", { cardNumber: 1, version: await version(page), subtaskId: "s2", finished: true });
  await expect(dialog.getByRole("checkbox", { name: "Review" })).toBeChecked();
  await agentRequest(page, "kanri_update_subtask", { cardNumber: 1, version: await version(page), subtaskId: "s1", name: "Write draft" });
  await expect(dialog.getByRole("checkbox", { name: "Write draft" })).toBeChecked();
  await expect(dialog.getByText("2 of 3 subtasks")).toBeVisible();

  await agentRequest(page, "kanri_tag_card", { cardNumber: 1, version: await version(page), tagId: "backend" });
  await expect(dialog.getByRole("button", { name: "Remove tag Backend" })).toBeVisible();
  await agentRequest(page, "kanri_untag_card", { cardNumber: 1, version: await version(page), tagId: "bug" });
  await expect(dialog.getByRole("button", { name: "Remove tag Bug" })).toHaveCount(0);

  // The user can carry on in the editor with the agent's changes in place
  await dialog.getByRole("checkbox", { name: "Ship" }).check();
  await expect(dialog.getByText("3 of 3 subtasks")).toBeVisible();
  const card = await agentRequest(page, "kanri_get_card", { cardNumber: 1 });
  expect(card.structuredContent).toMatchObject({
    card: {
      subtasks: [
        { id: "s1", name: "Write draft", finished: true },
        { id: "s2", name: "Review", finished: true },
        { name: "Ship", finished: true },
      ],
      tags: [{ id: "backend", name: "Backend" }],
    },
  });
});
