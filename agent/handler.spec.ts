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

import { afterEach, describe, expect, it, vi } from "vitest";
import { agentTest } from "./testing";

describe("agent request handler", () => {
  afterEach(() => vi.useRealTimers());

  it("waits for boards that are still loading, then answers", async () => {
    vi.useFakeTimers();
    const { call, boards } = agentTest();
    const reply = call("kanri_list_boards");

    await vi.advanceTimersByTimeAsync(4000);
    boards.boards = [{ id: "b", title: "Trip", columns: [] }];
    boards.initialized = true;

    expect((await reply).structuredContent).toEqual({ boards: [{ id: "b", title: "Trip", cardCount: 0, columns: [] }] });
  });

  it("gives up after 5 seconds of loading", async () => {
    vi.useFakeTimers();
    const { call } = agentTest();
    const reply = call.error("kanri_list_boards");

    await vi.advanceTimersByTimeAsync(5000);
    expect(await reply).toBe("Kanri is still loading, retry shortly.");
  });

  it("refuses every request when the boards failed to load", async () => {
    const { call, boards } = agentTest();
    boards.loadFailed = true;
    expect(await call.error("kanri_list_boards")).toMatch(/failed to load your boards/);
  });

  it("refuses a request waiting on boards that then fail to load", async () => {
    const { call, boards } = agentTest();
    const reply = call.error("kanri_list_boards");
    boards.loadFailed = true;
    expect(await reply).toMatch(/failed to load your boards/);
  });

  it("refuses every request while agent access is switched off", async () => {
    let enabled = false;
    const { call, loadBoards } = agentTest({ accessEnabled: () => enabled });
    loadBoards([]);
    expect(await call.error("kanri_list_boards")).toBe("Agent access is turned off in Kanri's Settings.");
    enabled = true;
    expect(await call.ok("kanri_list_boards")).toEqual({ boards: [] });
  });

  it("returns a tool error for an unknown tool", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([]);
    expect(await call.error("kanri_delete_board", { boardId: "b" })).toMatch(/Unknown tool "kanri_delete_board"/);
  });

  it("returns a tool error for input the catalogue does not allow", async () => {
    const { call, loadBoards } = agentTest();
    loadBoards([]);
    expect(await call.error("kanri_list_boards", { surprise: true })).toMatch(/Invalid input.*surprise/s);
  });
});
