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

import { describe, expect, it, vi } from "vitest";
import type { Board } from "@/types/kanban-types";
import { agentTest } from "../testing";

// The Tauri store plugin: an in-memory file whose `disk` holds what the last save wrote
const tauriFile = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  disk: {} as Record<string, unknown>,
  reset(disk: Record<string, unknown>) {
    this.disk = JSON.parse(JSON.stringify(disk));
    this.data = JSON.parse(JSON.stringify(disk));
  },
}));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      return tauriFile.data[key];
    }
    async set(key: string, value: unknown) {
      tauriFile.data[key] = JSON.parse(JSON.stringify(value));
    }
    async save() {
      tauriFile.disk = JSON.parse(JSON.stringify(tauriFile.data));
    }
  },
}));

const bug = { id: "tag-bug", text: "Bug", color: "#00ff00" };

const setup = async () => {
  tauriFile.reset({ boards: [{ id: "app", title: "App", globalTags: [bug], columns: [] } satisfies Board] });
  const agent = agentTest();
  await agent.boards.init();
  return agent;
};

const savedTags = () => (tauriFile.disk.boards as Board[])[0]!.globalTags;

describe("kanri_create_tag", () => {
  it("adds a tag to the board and replies once it is saved", async () => {
    const { call } = await setup();

    const result = await call.ok("kanri_create_tag", { boardId: "app", name: "  needs-triage " });

    expect(result).toEqual({ tag: { id: expect.any(String), name: "needs-triage", color: null }, created: true });
    expect(savedTags()).toEqual([bug, { id: result.tag.id, text: "needs-triage" }]);
    expect((await call.ok("kanri_get_board", { boardId: "app" })).tags).toContainEqual(result.tag);
  });

  it("returns the existing tag of the same name, ignoring case and surrounding spaces", async () => {
    const { call } = await setup();

    const result = await call.ok("kanri_create_tag", { boardId: "app", name: " BUG ", color: "#123456" });

    expect(result).toEqual({ tag: { id: "tag-bug", name: "Bug", color: "#00ff00" }, created: false });
    expect(savedTags()).toEqual([bug]);
  });

  it("is idempotent: a second call returns the tag the first created", async () => {
    const { call } = await setup();
    const first = await call.ok("kanri_create_tag", { boardId: "app", name: "ready-for-agent" });

    const second = await call.ok("kanri_create_tag", { boardId: "app", name: "Ready-For-Agent" });

    expect(second).toEqual({ tag: first.tag, created: false });
    expect(savedTags()).toHaveLength(2);
  });

  it("colours the tag as the tag editor does", async () => {
    const { call } = await setup();

    const result = await call.ok("kanri_create_tag", { boardId: "app", name: "wontfix", color: "#DC2626" });

    expect(result.tag).toEqual({ id: expect.any(String), name: "wontfix", color: "#dc2626" });
    expect(savedTags()![1]).toEqual({
      id: result.tag.id,
      text: "wontfix",
      color: "#dc2626",
      style: "background-color: #dc2626; color: #f4f4f5",
    });
  });

  it("names an unknown board", async () => {
    const { call } = await setup();

    const error = await call.error("kanri_create_tag", { boardId: "nope", name: "x" });

    expect(error).toContain('"nope"');
    expect(error).toContain("kanri_list_boards");
  });

  it("refuses a colour the tag editor can't make", async () => {
    const { call } = await setup();

    for (const color of ["red", "#fff", "bg-red-600", "#12345g"]) {
      expect(await call.error("kanri_create_tag", { boardId: "app", name: "x", color })).toContain("#rrggbb");
    }
    expect(savedTags()).toEqual([bug]);
  });

  it("refuses an empty name or one over 50 characters", async () => {
    const { call } = await setup();

    expect(await call.error("kanri_create_tag", { boardId: "app", name: "   " })).toContain("must not be empty");
    expect(await call.error("kanri_create_tag", { boardId: "app", name: "x".repeat(51) })).toContain("at most 50");
    expect((await call.ok("kanri_create_tag", { boardId: "app", name: ` ${"x".repeat(50)} ` })).created).toBe(true);
  });
});
