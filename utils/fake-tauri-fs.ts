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

// An in-memory stand-in for the Tauri file system plugin, for unit tests:
//   vi.mock("@tauri-apps/plugin-fs", () => import("@/utils/fake-tauri-fs"));
//   vi.mock("@tauri-apps/api/path", () => import("@/utils/fake-tauri-fs"));

export const dataDir = "/data";

export const disk = {
  files: new Map<string, Uint8Array>(),
  folders: new Set<string>(),
  full: false,
  /** Paths that cannot be renamed or removed, as when another program holds them open. */
  locked: new Set<string>(),
  reset(files: Record<string, string> = {}) {
    this.files = new Map();
    this.folders = new Set(["/"]);
    this.full = false;
    this.locked = new Set();
    for (const [path, text] of Object.entries(files)) this.put(path, new TextEncoder().encode(text));
  },
  put(path: string, bytes: Uint8Array) {
    for (let at = path.lastIndexOf("/"); at > 0; at = path.lastIndexOf("/", at - 1)) this.folders.add(path.slice(0, at));
    this.files.set(path, bytes);
  },
  paths() {
    return [...this.files.keys()].sort();
  },
};

const missing = (path: string) => new Error(`failed at ${path}: No such file or directory (os error 2)`);
const within = (path: string, folder: string) => path === folder || path.startsWith(`${folder}/`);
const busy = (path: string) => {
  if (disk.locked.has(path)) throw new Error(`failed at ${path}: Permission denied (os error 13)`);
};
const parent = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";

export const appDataDir = async () => dataDir;
export const join = async (...parts: string[]) => parts.join("/");

export const mkdir = async (path: string) => {
  disk.put(`${path}/x`, new Uint8Array());
  disk.files.delete(`${path}/x`);
};
export const exists = async (path: string) => disk.files.has(path) || disk.folders.has(path);
export const stat = async (path: string) => {
  const file = disk.files.get(path);
  if (!file && !disk.folders.has(path)) throw missing(path);
  return { size: file?.length ?? 0, isFile: !!file, isDirectory: !file };
};
export const writeFile = async (path: string, data: Uint8Array, { append = false } = {}) => {
  if (!disk.folders.has(parent(path))) throw missing(path);
  if (disk.full) {
    disk.files.set(path, data.slice(0, 1));
    throw new Error("No space left on device (os error 28)");
  }
  disk.files.set(path, append ? new Uint8Array(Buffer.concat([disk.files.get(path) ?? new Uint8Array(), data])) : data);
};
export const copyFile = async (from: string, to: string) => {
  const bytes = disk.files.get(from);
  if (!bytes) throw missing(from);
  await writeFile(to, bytes);
};
export const rename = async (from: string, to: string) => {
  if (!(await exists(from))) throw missing(from);
  if (!disk.folders.has(parent(to))) throw missing(to);
  busy(from);
  if ([...disk.files.keys()].some((file) => file.startsWith(`${to}/`))) {
    throw new Error(`failed at ${to}: Directory not empty (os error 66)`);
  }
  for (const [path, bytes] of [...disk.files]) {
    if (!within(path, from)) continue;
    disk.files.delete(path);
    disk.put(to + path.slice(from.length), bytes);
  }
  for (const folder of [...disk.folders]) {
    if (!within(folder, from)) continue;
    disk.folders.delete(folder);
    disk.folders.add(to + folder.slice(from.length));
  }
};
export const remove = async (path: string) => {
  if (!(await exists(path))) throw missing(path);
  busy(path);
  for (const file of [...disk.files.keys()]) if (within(file, path)) disk.files.delete(file);
  for (const folder of [...disk.folders]) if (within(folder, path)) disk.folders.delete(folder);
};
export const readDir = async (path: string) => {
  if (!disk.folders.has(path)) throw missing(path);
  const names = new Map<string, boolean>();
  for (const folder of disk.folders) if (folder !== path && parent(folder) === path) names.set(folder.slice(path.length + 1), true);
  for (const file of disk.files.keys()) if (parent(file) === path) names.set(file.slice(path.length + 1), false);
  return [...names].map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory }));
};
export const open = async (path: string) => {
  const bytes = disk.files.get(path);
  if (!bytes) throw missing(path);
  let at = 0;
  return {
    read: async (buffer: Uint8Array) => {
      const part = bytes.slice(at, at + buffer.length);
      buffer.set(part);
      at += part.length;
      return part.length || null;
    },
    close: async () => {},
  };
};
