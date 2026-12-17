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

// An in-memory stand-in for the Tauri store plugin, for handler tests of
// write tools. Use it with
//   vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));
// `tauriFile.disk` holds what the last successful save wrote. Set
// `holdSaves` to keep saves pending until `releaseSaves()` is called.

export const tauriFile = {
  data: {} as Record<string, unknown>,
  disk: {} as Record<string, unknown>,
  saves: 0,
  failSaves: false,
  holdSaves: false,
  held: [] as (() => void)[],
  reset(disk: Record<string, unknown> = {}) {
    this.disk = JSON.parse(JSON.stringify(disk));
    this.data = JSON.parse(JSON.stringify(disk));
    this.saves = 0;
    this.failSaves = false;
    this.holdSaves = false;
    this.held = [];
  },
  releaseSaves() {
    this.holdSaves = false;
    const held = this.held;
    this.held = [];
    held.forEach((release) => release());
  },
};

export class LazyStore {
  async get(key: string) {
    return tauriFile.data[key];
  }
  async set(key: string, value: unknown) {
    tauriFile.data[key] = JSON.parse(JSON.stringify(value));
  }
  async save() {
    if (tauriFile.holdSaves) await new Promise<void>((resolve) => tauriFile.held.push(resolve));
    if (tauriFile.failSaves) throw new Error("disk full");
    tauriFile.saves++;
    tauriFile.disk = JSON.parse(JSON.stringify(tauriFile.data));
  }
}
