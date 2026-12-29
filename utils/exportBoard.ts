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

import type { Board } from "@/types/kanban-types";
import type { ComposerTranslation } from "vue-i18n";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { attachmentBytes, formatSize, usedFileIds } from "@/utils/attachments";
import { exportWithFiles, PartialExportError } from "@/utils/exportFiles";

const maxNamedFiles = 10;

/** The message `key` with the names of the missing files, cut off after the first few. */
export const missingFilesMessage = (key: string, missing: string[], t: ComposerTranslation) => {
  const names = missing.slice(0, maxNamedFiles).join(", ");
  const count = missing.length - maxNamedFiles;
  return t(key, { names: count > 0 ? t("pages.import.missingNamesMore", { names, count }) : names });
};

/**
 * Exports as JSON, or as a folder with the attached files if there are any and the user wants them.
 * Returns the files that were not there to include, for the caller to report, or
 * null when cancelled, or when it failed and the user was told.
 */
export const exportData = async (
  data: object,
  boards: Board[],
  names: { file: string; folder: string; title: string },
  t: ComposerTranslation,
  locale: string,
  onCopying?: () => void,
): Promise<{ missing: string[] } | null> => {
  const count = usedFileIds(boards).size;
  const withFiles = count > 0 && (await ask(
    t("pages.import.exportFilesQuestion", { count, size: formatSize(attachmentBytes(boards), locale) }, count),
    { title: t("pages.import.exportFilesTitle"), okLabel: t("pages.import.exportFilesYes"), cancelLabel: t("pages.import.exportFilesNo") },
  ));
  const target = withFiles
    ? await open({ directory: true, recursive: true, title: t("pages.import.exportFilesDialogTitle") })
    : await save({ defaultPath: `./${names.file}`, filters: [{ extensions: ["json"], name: "JSON File" }], title: names.title });
  if (typeof target !== "string") return null;

  try {
    if (!withFiles) {
      await writeTextFile(target, JSON.stringify(data, null, 2));
      return { missing: [] };
    }
    onCopying?.();
    return await exportWithFiles(target, names.folder, data, boards);
  } catch (error) {
    console.error("Could not export:", error);
    const text = error instanceof PartialExportError
      ? t("pages.import.exportFailedLeftover", { folder: error.folder })
      : t("pages.import.exportFailed");
    await message(text, { kind: "error" });
    return null;
  }
};

/** Asks where to save the board and writes it there. */
export const exportBoard = async (board: Board, t: ComposerTranslation, locale: string) => {
  const name = `${new Date().toISOString().slice(0, 10)}_kanri_board_${board.id}_export`;
  const names = { file: `${name}.json`, folder: name, title: t("pages.import.exportPartialJsonDialogTitle") };
  const result = await exportData(board, [board], names, t, locale);
  if (result?.missing.length) {
    await message(missingFilesMessage("pages.import.exportFilesMissing", result.missing, t), { kind: "warning" });
  }
};
