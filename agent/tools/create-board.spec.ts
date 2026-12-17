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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentTest } from "../testing";
import { tauriFile } from "../fake-tauri-store";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));

type SavedBoard = { id: string; title: string; columns: { id: string; title: string; cards: unknown[] }[] };
const savedBoards = () => (tauriFile.disk.boards ?? []) as SavedBoard[];

/** A handler over boards loaded from the fake disk, so changes are saved. */
const writeTest = async (disk: Record<string, unknown> = { boards: [] }) => {
  tauriFile.reset(disk);
  const test = agentTest();
  await test.boards.init();
  return test;
};

describe("kanri_create_board", () => {
  beforeEach(() => tauriFile.reset());

  it("creates a board with Backlog, Todo, Work in progress and Done when no columns are given", async () => {
    const { call } = await writeTest();

    const result = await call.ok("kanri_create_board", { title: "Launch" });

    expect(result).toEqual({
      board: {
        id: expect.any(String),
        title: "Launch",
        columns: [
          { id: expect.any(String), title: "Backlog" },
          { id: expect.any(String), title: "Todo" },
          { id: expect.any(String), title: "Work in progress" },
          { id: expect.any(String), title: "Done" },
        ],
      },
    });
    const [saved] = savedBoards();
    expect(saved).toMatchObject({ id: result.board.id, title: "Launch" });
    expect(saved!.columns.map((c) => c.id)).toEqual(result.board.columns.map((c) => c.id));
    expect(saved!.columns.every((c) => c.cards.length === 0)).toBe(true);
  });

  it("uses the given column titles, trimmed, in order", async () => {
    const { call } = await writeTest();

    const result = await call.ok("kanri_create_board", { title: "  Trip  ", columns: [" Ideas ", "Booked"] });

    expect(result.board.title).toBe("Trip");
    expect(result.board.columns.map((c) => c.title)).toEqual(["Ideas", "Booked"]);
    expect(savedBoards()[0]!.columns.map((c) => c.title)).toEqual(["Ideas", "Booked"]);
  });

  it("looks like a board made in the New board form", async () => {
    const { call, boards } = await writeTest();

    const { board } = await call.ok("kanri_create_board", { title: "Launch" });

    const stored = boards.boardById(board.id)!;
    expect(stored.createdAt).toBeInstanceOf(Date);
    expect(stored.lastEdited).toBeInstanceOf(Date);
    expect(stored.columns.every((c) => c.cards.length === 0)).toBe(true);
  });

  it("gives each board its own column IDs", async () => {
    const { call } = await writeTest();

    const first = await call.ok("kanri_create_board", { title: "One" });
    const second = await call.ok("kanri_create_board", { title: "One" });

    expect(second.board.id).not.toBe(first.board.id);
    const ids = [...first.board.columns, ...second.board.columns].map((c) => c.id);
    expect(new Set(ids).size).toBe(8);
    expect(savedBoards()).toHaveLength(2);
  });

  it.each([
    [{ title: "" }, "Board title must not be empty"],
    [{ title: "   " }, "Board title must not be empty"],
    [{ title: "x".repeat(501) }, "Board title must be at most 500 characters"],
    [{ title: "Trip", columns: [] }, "Give at least one column title"],
    [{ title: "Trip", columns: ["Todo", " "] }, "Column title must not be empty"],
    [{ title: "Trip", columns: ["x".repeat(501)] }, "Column title must be at most 500 characters"],
    [{}, "title"],
    [{ title: "Trip", cards: [] }, "cards"],
  ])("rejects %j, saying what is allowed", async (args, message) => {
    const { call } = await writeTest();

    expect(await call.error("kanri_create_board", args)).toContain(message);
    expect(savedBoards()).toHaveLength(0);
  });

  it("accepts a title of exactly 500 characters", async () => {
    const { call } = await writeTest();

    const { board } = await call.ok("kanri_create_board", { title: "x".repeat(500) });

    expect(board.title).toHaveLength(500);
  });

  it("replies only once the board is saved to disk", async () => {
    const { call } = await writeTest();
    tauriFile.holdSaves = true;

    let replied = false;
    const reply = call("kanri_create_board", { title: "Launch" }).then((result) => {
      replied = true;
      return result;
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(replied).toBe(false);
    expect(savedBoards()).toHaveLength(0);

    tauriFile.releaseSaves();
    expect((await reply).isError).toBeFalsy();
    expect(savedBoards().map((b) => b.title)).toEqual(["Launch"]);
  });

  it("reports an error when the board cannot be saved", async () => {
    const { call } = await writeTest();
    tauriFile.failSaves = true;

    expect(await call.error("kanri_create_board", { title: "Launch" })).toContain("disk full");
  });
});
