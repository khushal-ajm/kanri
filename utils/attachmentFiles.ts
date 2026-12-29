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

// The one place that touches Kanri's attachments folder:
//   files/<fileId>/<fileName>          files that cards use
//   incoming/<fileId>/<fileName>       copies under way, and files the agent helper hands over
//   trash/<yyyy-mm-dd>/<fileId>/...    files no card uses, kept 30 days

import { convertFileSrc } from "@tauri-apps/api/core";
import { appDataDir, join } from "@tauri-apps/api/path";
import { copyFile, exists, mkdir, open, readDir, remove, rename, stat, writeFile } from "@tauri-apps/plugin-fs";
import type { Attachment, Board } from "@/types/kanban-types";
import { cleanFileName, isBareFileName, isFileId, usedFileIds } from "@/utils/attachments";
import { generateUniqueID } from "@/utils/idGenerator";

export interface StoredFile {
  fileId: string;
  fileName: string;
  size: number;
}

type FileRef = Pick<Attachment, "fileId" | "fileName">;

/** A file on disk, or one that was pasted. */
export type FileSource = { path: string } | { name: string; blob: Blob };

export class AttachmentFileError extends Error {
  constructor(readonly reason: "folder" | "diskFull" | "missing" | "unreadable", options?: ErrorOptions) {
    super(`Attachment file: ${reason}`, options);
  }
}

const trashDays = 30;
const progressEveryMs = 250;
const blobPartBytes = 8 * 1024 * 1024;

// Asked for once, as each time is a call to Rust. A failure is not remembered.
let dataDir: string | undefined;
const folder = async (...parts: string[]) => join((dataDir ??= await appDataDir()), "attachments", ...parts);

const asFileError = (cause: unknown) => {
  if (cause instanceof AttachmentFileError) return cause;
  const text = String(cause);
  // 28 on macOS and Linux, 112 on Windows
  if (/os error (28|112)\b/.test(text)) return new AttachmentFileError("diskFull", { cause });
  if (/os error [23]\b/.test(text)) return new AttachmentFileError("missing", { cause });
  return new AttachmentFileError("unreadable", { cause });
};

export const sourceName = (source: FileSource): string =>
  "path" in source ? source.path.split(/[\\/]/).pop()! : source.name;

type OnProgress = (copied: number, total: number) => void;

const stopIfCancelled = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new Error("Cancelled");
};

/** Writes a pasted file in parts, so a large one is never whole in memory. */
const writeBlob = async (path: string, blob: Blob, onProgress?: OnProgress, signal?: AbortSignal) => {
  let written = 0;
  // At least once, so an empty file is made too
  do {
    stopIfCancelled(signal);
    const part = new Uint8Array(await blob.slice(written, written + blobPartBytes).arrayBuffer());
    // Shorter than it said, so going on would never end
    if (part.length === 0 && written < blob.size) throw new AttachmentFileError("unreadable");
    await writeFile(path, part, { append: true });
    written += part.length;
    onProgress?.(written, blob.size);
  } while (written < blob.size);
};

/**
 * Copies a file in. It is complete once this resolves, and nothing is left behind if it fails.
 * Cancelling makes it fail, though a file on disk is copied to its end first: Tauri can't stop that.
 */
export const storeFile = async (source: FileSource, onProgress?: OnProgress, signal?: AbortSignal): Promise<StoredFile> => {
  const fileId = generateUniqueID();
  const fileName = cleanFileName(sourceName(source));
  const incoming = await folder("incoming", fileId);
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    let total = 0;
    if ("path" in source) {
      const info = await stat(source.path);
      if (!info.isFile) throw new AttachmentFileError("folder");
      total = info.size;
    }
    await mkdir(incoming, { recursive: true });
    const copy = await join(incoming, fileName);
    if ("path" in source) {
      if (onProgress) {
        timer = setInterval(() => void stat(copy).then(({ size }) => onProgress(size, total), () => {}), progressEveryMs);
      }
      await copyFile(source.path, copy);
    } else {
      await writeBlob(copy, source.blob, onProgress, signal);
    }
    stopIfCancelled(signal);
    const { size } = await stat(copy);
    await mkdir(await folder("files"), { recursive: true });
    await rename(incoming, await folder("files", fileId));
    return { fileId, fileName, size };
  } catch (error) {
    await remove(incoming, { recursive: true }).catch(() => {});
    throw asFileError(error);
  } finally {
    clearInterval(timer);
  }
};

/** Takes over a file the agent helper staged. Its staging ID becomes its file ID. */
export const adoptStagedFile = async ({ fileId, fileName, size }: StoredFile): Promise<StoredFile> => {
  if (!isFileId(fileId) || !isBareFileName(fileName)) throw new AttachmentFileError("missing");
  try {
    const info = await stat(await folder("incoming", fileId, fileName));
    if (!info.isFile || info.size !== size) throw new AttachmentFileError("missing");
    await mkdir(await folder("files"), { recursive: true });
    await rename(await folder("incoming", fileId), await folder("files", fileId));
    return { fileId, fileName, size };
  } catch (error) {
    throw asFileError(error);
  }
};

/** Deletes a stored file that no card has used yet. */
export const discardFile = async (fileId: string) => {
  if (isFileId(fileId)) await remove(await folder("files", fileId), { recursive: true }).catch(() => {});
};

export const filePath = ({ fileId, fileName }: FileRef): Promise<string> => folder("files", fileId!, fileName!);

/** An address an `<img>` or `<video>` can load. */
export const fileUrl = async (file: FileRef): Promise<string> => convertFileSrc(await filePath(file));

export const fileExists = async (file: FileRef): Promise<boolean> =>
  !!file.fileId && !!file.fileName && (await exists(await filePath(file)));

/** `fileUrl`, or nothing when the file is not there. */
export const existingFileUrl = async (file: FileRef): Promise<string> => {
  if (!file.fileId || !file.fileName) return "";
  const path = await filePath(file);
  return (await exists(path)) ? convertFileSrc(path) : "";
};

/** The first part of a text file, so a huge log opens at once. */
export const readTextStart = async (file: FileRef, maxBytes = 1_000_000): Promise<{ text: string; cut: boolean }> => {
  const handle = await open(await filePath(file), { read: true });
  try {
    // One byte more than shown, to know whether there is more
    const buffer = new Uint8Array(maxBytes + 1);
    let length = 0;
    while (length < buffer.length) {
      const read = await handle.read(buffer.subarray(length));
      if (!read) break;
      length += read;
    }
    const cut = length > maxBytes;
    // Streaming holds back a character split at the cut, so it does not show as a replacement
    const text = new TextDecoder().decode(buffer.subarray(0, Math.min(length, maxBytes)), { stream: cut });
    return { text, cut };
  } finally {
    await handle.close();
  }
};

const names = async (path: string) => ((await exists(path)) ? (await readDir(path)).map(({ name }) => name) : []);

const dayName = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

const isDayName = (name: string) => /^\d{4}-\d{2}-\d{2}$/.test(name);

/** Runs one part of the tidying. A failure is logged, so one stuck file does not stop the rest. */
const attempt = async (what: string, step: () => Promise<unknown>): Promise<boolean> => {
  try {
    await step();
    return true;
  } catch (error) {
    console.error(`Could not ${what}:`, error);
    return false;
  }
};

/**
 * Tidies the folder. Call it once at startup, only after the boards loaded.
 * Entries Kanri did not make, such as `.DS_Store`, are left alone.
 */
export const cleanAttachments = async (boards: readonly Board[], today = new Date()): Promise<void> => {
  if (!(await exists(await folder()))) return;
  await remove(await folder("incoming"), { recursive: true }).catch(() => {});

  // A damaged .kanri.dat loads as no boards, without an error. Every file would then
  // look unused, and old trash would be deleted while the cards may yet come back.
  if (!boards.length) return;
  const used = usedFileIds(boards);

  const stored = new Set((await names(await folder("files"))).filter(isFileId));
  const oldest = dayName(new Date(today.getFullYear(), today.getMonth(), today.getDate() - trashDays));
  for (const day of (await names(await folder("trash"))).filter(isDayName)) {
    await attempt(`tidy the trash of ${day}`, async () => {
      let stuck = false;
      for (const fileId of await names(await folder("trash", day))) {
        if (!used.has(fileId)) continue;
        const restored = await attempt(`restore attachment ${fileId}`, async () => {
          if (stored.has(fileId)) {
            if ((await names(await folder("files", fileId))).length) return;
            // An empty folder holds no file, and is in the way of the one in the trash
            await remove(await folder("files", fileId));
          }
          await mkdir(await folder("files"), { recursive: true });
          await rename(await folder("trash", day, fileId), await folder("files", fileId));
        });
        if (restored) stored.add(fileId);
        else stuck = true;
      }
      // A day still holding a used file stays, however old
      if (day < oldest && !stuck) await remove(await folder("trash", day), { recursive: true });
    });
  }

  const todaysTrash = await folder("trash", dayName(today));
  for (const fileId of stored) {
    if (used.has(fileId)) continue;
    await attempt(`trash attachment ${fileId}`, async () => {
      await mkdir(todaysTrash, { recursive: true });
      await rename(await folder("files", fileId), await join(todaysTrash, fileId));
    });
  }
};

/** For "Delete all data". */
export const deleteAllAttachments = async (): Promise<void> => {
  const all = await folder();
  if (await exists(all)) await remove(all, { recursive: true });
};

let tidied: () => void;
/** Resolves once startup cleaning is over, so nothing is adopted while it runs. */
export const attachmentsTidied = new Promise<void>((resolve) => (tidied = resolve));
export const markAttachmentsTidied = () => tidied();
