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

import { ref } from "vue";
import { AttachmentFileError, discardFile, sourceName, storeFile, type FileSource, type StoredFile } from "@/utils/attachmentFiles";
import { generateUniqueID } from "@/utils/idGenerator";

type Reason = AttachmentFileError["reason"];

export interface FileCopy {
  key: string;
  /** The card the file is for. */
  owner: string;
  name: string;
  copied: number;
  total: number;
  status: "copying" | "failed";
  reason?: Reason;
}

/** Most copies are instant, so only slow ones are shown. */
const showAfterMs = 500;

export interface FailedCopy {
  source: FileSource;
  reason: Reason;
}

interface StoreOptions {
  /** Gets each file as it finishes, with its index in `sources`. */
  onStored?: (file: StoredFile, index: number) => void;
  /** Whether a failed copy stays listed. Turn it off if whoever asked shows failures itself. */
  showFailures?: boolean;
}

/** Copies files into Kanri, showing slow and failed copies. It goes on if the card is closed meanwhile. */
export const useFileCopies = () => {
  const copies = ref<FileCopy[]>([]);
  const underWay = new Map<string, AbortController>();

  const drop = (key: string) => {
    copies.value = copies.value.filter((copy) => copy.key !== key);
  };
  const change = (key: string, changes: Partial<FileCopy>) => {
    copies.value = copies.value.map((copy) => (copy.key === key ? { ...copy, ...changes } : copy));
  };

  const storeOne = async (source: FileSource, owner: string, showFailures: boolean): Promise<{ file?: StoredFile; failed?: FailedCopy; cancelled?: FileSource }> => {
    const cancel = new AbortController();
    const copy: FileCopy = { key: generateUniqueID(), owner, name: sourceName(source), copied: 0, total: 0, status: "copying" };
    underWay.set(copy.key, cancel);
    // Progress is kept on this object too, so a row that shows late starts with what was copied already
    const timer = setTimeout(() => copies.value.push({ ...copy }), showAfterMs);
    try {
      const file = await storeFile(source, (copied, total) => {
        Object.assign(copy, { copied, total });
        change(copy.key, { copied, total });
      }, cancel.signal);
      drop(copy.key);
      if (!cancel.signal.aborted) return { file };
      await discardFile(file.fileId);
      return { cancelled: source };
    } catch (error) {
      drop(copy.key);
      if (cancel.signal.aborted) return { cancelled: source };
      const reason: Reason = error instanceof AttachmentFileError ? error.reason : "unreadable";
      console.error("Could not attach a file:", error);
      if (showFailures) copies.value.push({ ...copy, status: "failed", reason });
      return { failed: { source, reason } };
    } finally {
      clearTimeout(timer);
      underWay.delete(copy.key);
    }
  };

  /** Copies files at the same time. */
  const storeAll = async (sources: FileSource[], owner: string, { onStored, showFailures = true }: StoreOptions = {}) => {
    const results = await Promise.all(sources.map(async (source, index) => {
      const result = await storeOne(source, owner, showFailures);
      if (result.file) onStored?.(result.file, index);
      return result;
    }));
    return {
      stored: results.flatMap(({ file }): StoredFile[] => (file ? [file] : [])),
      failed: results.flatMap(({ failed }) => (failed ? [failed] : [])),
      cancelled: results.flatMap(({ cancelled }) => (cancelled ? [cancelled] : [])),
    };
  };

  /** Hides a failed copy, or cancels one under way and throws away what it copied. */
  const dismiss = (key: string) => {
    underWay.get(key)?.abort();
    drop(key);
  };

  return { copies, storeAll, dismiss };
};
