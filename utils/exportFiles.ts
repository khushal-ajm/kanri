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

// Export and import with files: a folder with data.json and
// attachments/<fileId>/<fileName>. Files are copied one by one, so their size
// doesn't matter.

import { join } from "@tauri-apps/api/path";
import { copyFile, exists, mkdir, readTextFile, remove, writeTextFile } from "@tauri-apps/plugin-fs";
import type { Attachment, Board } from "@/types/kanban-types";
import { discardFile, fileExists, filePath, storeFile } from "@/utils/attachmentFiles";
import { usedFileIds } from "@/utils/attachments";

/** Every attachment with a file, grouped by the stored file they share. */
const byFile = (boards: readonly Board[]) => {
  const files = new Map<string, Attachment[]>();
  for (const board of boards) {
    for (const column of board.columns) {
      for (const card of column.cards) {
        for (const attachment of card.attachments ?? []) {
          if (!attachment.fileId) continue;
          files.set(attachment.fileId, [...(files.get(attachment.fileId) ?? []), attachment]);
        }
      }
    }
  }
  return files;
};

/** A failed export whose incomplete folder could not be removed either. */
export class PartialExportError extends Error {
  constructor(readonly folder: string, options?: ErrorOptions) {
    super(`Incomplete export left in ${folder}`, options);
  }
}

/** Removes the folder it made if it fails, and never one that was already there. */
export const exportWithFiles = async (parentFolder: string, folderName: string, data: object, boards: readonly Board[]) => {
  let folder = await join(parentFolder, folderName);
  for (let n = 2; await exists(folder); n++) folder = await join(parentFolder, `${folderName} ${n}`);
  await mkdir(folder, { recursive: true });

  try {
    const missing: string[] = [];
    for (const [fileId, [attachment]] of byFile(boards)) {
      if (!(await fileExists(attachment!))) {
        missing.push(attachment!.name);
        continue;
      }
      const target = await join(folder, "attachments", fileId);
      await mkdir(target, { recursive: true });
      await copyFile(await filePath(attachment!), await join(target, attachment!.fileName!));
    }
    // Last, so a folder with data.json is a complete export
    await writeTextFile(await join(folder, "data.json"), JSON.stringify(data, null, 2));
    return { missing };
  } catch (error) {
    try {
      await remove(folder, { recursive: true });
    } catch (removeError) {
      console.error("Could not remove the incomplete export:", removeError);
      throw new PartialExportError(folder, { cause: error });
    }
    throw error;
  }
};

/** The data.json of an export folder, or why it can't be had. */
export const readExportData = async (folder: string): Promise<{ text: string } | { problem: "missing" | "unreadable" }> => {
  try {
    const path = await join(folder, "data.json");
    if (!(await exists(path))) return { problem: "missing" };
    return { text: await readTextFile(path) };
  } catch (error) {
    console.error("Could not read data.json:", error);
    return { problem: "unreadable" };
  }
};

/**
 * Stores each file of an export folder again and points the boards at the new copies,
 * whose IDs it returns.
 * `boards` must have been checked by the import schema, which only lets safe IDs and names through.
 * If a copy fails, the ones already made are removed and the error is thrown.
 */
export const importFiles = async (folder: string, boards: readonly Board[]) => {
  const missing: string[] = [];
  const copies: string[] = [];
  try {
    for (const [fileId, attachments] of byFile(boards)) {
      const path = await join(folder, "attachments", fileId, attachments[0]!.fileName!);
      if (!(await exists(path))) {
        missing.push(attachments[0]!.name);
        continue;
      }
      const stored = await storeFile({ path });
      copies.push(stored.fileId);
      for (const attachment of attachments) Object.assign(attachment, stored);
    }
  } catch (error) {
    await Promise.all(copies.map(discardFile));
    throw error;
  }
  return { missing, copies };
};

/** Deletes the copies of an import that was not saved, except any a board has come to use. */
export const discardCopies = async (copies: readonly string[], boards: readonly Board[]) => {
  const used = usedFileIds(boards);
  await Promise.all(copies.filter((fileId) => !used.has(fileId)).map(discardFile));
};
