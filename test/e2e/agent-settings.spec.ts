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

import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { appDataDir, deliverEvent, emittedEvents, expect, sampleData, test } from "./fixtures";

/** The helper program in the source folder this Kanri was built from. */
const helperPath = fileURLToPath(new URL("../../agent-helper/dist/kanri-agent.js", import.meta.url));
/** The socket of a development build, which these tests run against, separate from the installed app's. */
const devSocket = `${appDataDir}/agent-dev.sock`;

/** Records clipboard writes, since test browsers don't all allow reading the clipboard. */
const recordClipboard = (page: Page) =>
  page.addInitScript(() => {
    const copied: string[] = [];
    Object.assign(window, { __copied: copied });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => void copied.push(text) },
    });
  });
const copiedText = (page: Page) => page.evaluate(() => (window as unknown as { __copied: string[] }).__copied.at(-1));

const withAgentAccess = { ...sampleData(), agentAccessEnabled: true };

test.describe("with agent access on", () => {
  test.use({ saved: withAgentAccess });

  test("Settings shows whether an agent is connected, as it changes", async ({ page }) => {
    await page.goto("/settings");
    const status = page.getByRole("status", { name: "Connection" });
    await expect(status).toHaveText("No agent connected");

    await deliverEvent(page, "agent://status", { connected: true });
    await expect(status).toHaveText("An agent is connected");
    await deliverEvent(page, "agent://status", { connected: false });
    await expect(status).toHaveText("No agent connected");
  });

  test("a connection made before Settings opens is shown", async ({ page }) => {
    await page.goto("/");
    await deliverEvent(page, "agent://status", { connected: true });
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("status", { name: "Connection" })).toHaveText("An agent is connected");
  });

  test("switching agent access off shows it as off", async ({ page }) => {
    await page.goto("/settings");
    await deliverEvent(page, "agent://status", { connected: true });
    await page.getByRole("switch", { name: "Agent access" }).click();
    await expect(page.getByRole("status", { name: "Connection" })).toHaveText("Agent access is off");
  });
});

test("the Claude Code command and Cursor configuration name the helper's path and the development socket, and can be copied", async ({ page }) => {
  await recordClipboard(page);
  await page.goto("/settings");

  const command = `claude mcp add --scope user kanri --env 'KANRI_SOCKET=${devSocket}' -- node ${helperPath}`;
  await expect(page.getByRole("region", { name: "Agents" })).toContainText(command);
  await page.getByRole("button", { name: "Copy the Claude Code command" }).click();
  expect(await copiedText(page)).toBe(command);
  await expect(page.getByRole("button", { name: "Copy the Claude Code command" })).toHaveText("Copied");

  await page.getByRole("button", { name: "Copy the Cursor configuration" }).click();
  expect(JSON.parse((await copiedText(page))!)).toEqual({
    mcpServers: { kanri: { command: "node", args: [helperPath], env: { KANRI_SOCKET: devSocket } } },
  });
});

test("Kanri tells its relay agent access is off once the setting is loaded", async ({ page }) => {
  await page.goto("/");
  await expect
    .poll(async () => (await emittedEvents(page)).filter((e) => e.event === "agent://access").map((e) => e.payload))
    .toEqual([{ enabled: false }]);
});

test.describe("on Windows", () => {
  test.use({ platform: "windows" });

  test("Settings shows agent access and points a development build at the debug pipe", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Agent access" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Agents" })).toContainText(
      "KANRI_SOCKET=\\\\.\\pipe\\tech.trobonox.kanri.agent-dev",
    );
  });
});
