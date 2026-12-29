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

// Kept apart from attachments.spec.ts: tidying can only finish once per test
// file, and these tests start before it has.

import { describe, expect, it, vi } from "vitest";
import { markAttachmentsTidied } from "@/utils/attachmentFiles";
import { disk } from "@/utils/fake-tauri-fs";
import { tauriFile } from "../fake-tauri-store";
import { agentTest } from "../testing";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));
vi.mock("@tauri-apps/plugin-fs", () => import("@/utils/fake-tauri-fs"));
vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

const incoming = `/data/attachments/incoming/${"1".repeat(32)}/shot.png`;
const input = {
  cardNumber: 7,
  attachments: [{ stagingId: "1".repeat(32), fileName: "shot.png", size: 6, sha256: "a".repeat(64) }],
};
const setup = async () => {
  disk.reset({ [incoming]: "pixels" });
  tauriFile.reset({ boards: [{ id: "app", title: "App", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 7, name: "Ship" }] }] }], lastCardNumber: 7 });
  const test = agentTest();
  await test.boards.init();
  return test;
};

describe("before startup tidying has finished", () => {
  it("replies at once when the boards failed to load, as tidying then never runs", async () => {
    const { call, boards } = await setup();
    boards.loadFailed = true;
    expect(await call.error("kanri_add_attachment", input)).toBeTruthy();
    expect(disk.paths()).toEqual([incoming]);
  });

  it("takes over no file until it has", async () => {
    const { call } = await setup();
    const adding = call.ok("kanri_add_attachment", input);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(disk.paths()).toEqual([incoming]);
    markAttachmentsTidied();
    expect((await adding).attachments).toMatchObject([{ created: true }]);
  });
});
