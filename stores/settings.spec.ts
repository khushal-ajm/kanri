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

import { createPinia, defineStore, setActivePinia } from "pinia";
import { isEnabled } from "@tauri-apps/plugin-autostart";
import { beforeEach, expect, it, vi } from "vitest";
import { ref } from "vue";
import { deleteAllAttachments } from "@/utils/attachmentFiles";

vi.mock("@tauri-apps/plugin-autostart", () => ({ enable: vi.fn(), disable: vi.fn(), isEnabled: vi.fn(async () => false) }));
vi.mock("@/utils/attachmentFiles", () => ({ deleteAllAttachments: vi.fn() }));

const store = { reset: vi.fn(async () => {}), get: vi.fn(async () => undefined), set: vi.fn(async () => {}) };

// The settings store relies on Nuxt's auto-imports
vi.stubGlobal("defineStore", defineStore);
vi.stubGlobal("ref", ref);
vi.stubGlobal("useTauriStore", () => ({ store }));
const { useSettingsStore } = await import("./settings");

beforeEach(() => setActivePinia(createPinia()));

it("resets the data before the attachments, and finishes even if their folder cannot be deleted", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(deleteAllAttachments).mockRejectedValue(new Error("file in use"));

  await expect(useSettingsStore().deleteAllData()).resolves.toBeUndefined();

  expect(store.reset).toHaveBeenCalledBefore(vi.mocked(deleteAllAttachments));
  expect(store.get).toHaveBeenCalledBefore(vi.mocked(deleteAllAttachments));
  expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("attachments"), expect.any(Error));
  logged.mockRestore();
});

it("still deletes the attachments and finishes when the settings cannot be loaded again", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(deleteAllAttachments).mockReset().mockResolvedValue(undefined);
  vi.mocked(isEnabled).mockRejectedValueOnce(new Error("autostart unavailable"));

  await expect(useSettingsStore().deleteAllData()).resolves.toBeUndefined();

  expect(deleteAllAttachments).toHaveBeenCalledOnce();
  expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("settings"), expect.any(Error));
  logged.mockRestore();
});
