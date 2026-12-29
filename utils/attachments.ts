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

// Attachment rules shared by the app, import and the agent helper, which
// bundles this file. It therefore imports only types.

import type { Attachment, Board, Card } from "../types/kanban-types";

/** File systems allow 255 bytes; the room left is for the copy's path. */
export const maxFileNameBytes = 200;

/** An ID Kanri or its helper made. Used as a folder name, so nothing else is accepted. */
export const isFileId = (id: string): boolean => /^[a-z0-9]{20,40}$/.test(id);

/** Whether a name is only a file name, with no folder. */
export const isBareFileName = (name: string): boolean => name !== "" && !/^\.+$/.test(name) && !/[\\/\0]/.test(name);

export const isWebUrl = (text: string): boolean => {
  try {
    return ["http:", "https:"].includes(new URL(text).protocol);
  } catch {
    return false;
  }
};

/** Names Windows keeps for devices. */
const reserved = /^(con|prn|aux|nul|com\d|lpt\d) *(\.|$)/i;
// Control characters, and the text-direction characters that can disguise an extension
// eslint-disable-next-line no-control-regex
const invisible = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;

const bytes = (text: string) => new TextEncoder().encode(text).length;

/** Cuts a name to the byte limit, keeping its extension and never splitting a character. */
const cutToBytes = (name: string): string => {
  if (bytes(name) <= maxFileNameBytes) return name;
  const extension = /\.[^.]{1,20}$/.exec(name)?.[0] ?? "";
  const room = maxFileNameBytes - bytes(extension);
  let body = "";
  // Iterating gives whole characters, so a surrogate pair is never cut in two
  for (const character of Array.from(name.slice(0, name.length - extension.length))) {
    if (bytes(body + character) > room) break;
    body += character;
  }
  return body + extension;
};

/** Drops spaces and dots at the end, and a space before the extension. Repeats until nothing changes. */
const tidy = (name: string): string => {
  let clean = name;
  let previous: string;
  do {
    previous = clean;
    clean = clean.replace(/ (\.[^. ]+)$/, "$1").replace(/^[. ]+|[. ]+$/g, "");
  } while (clean !== previous);
  return clean;
};

/**
 * Tidies, guards reserved names and cuts until the name stops changing. Reserved names get
 * a `_` in front, which is never reserved again, so this ends after at most a few rounds.
 */
const settle = (name: string): string => {
  let clean = name;
  for (;;) {
    const next = cutToBytes(tidy(reserved.test(clean) ? `_${clean}` : clean));
    if (next === clean) return clean;
    clean = next;
  }
};

/** A name that is safe as a file name on every system, and stays the same when cleaned again. */
export const cleanFileName = (name: string): string => {
  const base = name.split(/[\\/]/).pop()!;
  return settle(
    base
      .replace(invisible, "")
      .replace(/[<>:"|?*]+/g, " ")
      .replace(/\s+/g, " "),
  ) || "file";
};

const extensionOf = (name: string) => /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? "";

export type FileKind = "image" | "video" | "audio" | "text" | "pdf" | "archive" | "other" | "link";

const kinds: Partial<Record<FileKind, string>> = {
  image: "png jpg jpeg gif webp avif bmp svg",
  video: "mp4 mov webm m4v ogv",
  audio: "mp3 wav m4a ogg flac aac",
  text: "txt log md markdown json jsonl csv tsv xml html htm yml yaml toml ini conf css scss js mjs cjs ts tsx jsx vue py rb rs go java kt swift c h cpp hpp cs php sh bash zsh ps1 bat sql diff patch",
  pdf: "pdf",
  archive: "zip gz tgz tar 7z rar",
};
/** Plain data and styling, which opening cannot run. */
const plainText = "txt log md markdown json jsonl csv tsv xml yml yaml toml ini conf css scss sql diff patch";
/** Office and reading formats without macros. */
const documents = "docx xlsx pptx rtf pages numbers key epub";
const words = (list: string | undefined) => (list ?? "").split(" ");
/** Types that cannot run anything when opened. Every other extension asks first, so an unknown type is never trusted. */
const harmless = new Set([
  ...words(kinds.image).filter((extension) => extension !== "svg"),
  ...words(kinds.video),
  ...words(kinds.audio),
  ...words(kinds.pdf),
  ...words(kinds.archive),
  ...plainText.split(" "),
  ...documents.split(" "),
]);
const kindByExtension = new Map(
  Object.entries(kinds).flatMap(([kind, extensions]) => extensions.split(" ").map((e) => [e, kind as FileKind] as const)),
);

/** How a file is shown and previewed. */
export const fileKind = (attachment: Pick<Attachment, "kind" | "fileName">): FileKind =>
  attachment.kind === "link" ? "link" : (kindByExtension.get(extensionOf(attachment.fileName ?? "")) ?? "other");

/** Whether opening the file could run something. A file with no extension might, so it asks. */
export const canRun = (fileName: string): boolean => !harmless.has(extensionOf(fileName));

const sizeUnits = [["KB", 1e3], ["MB", 1e6], ["GB", 1e9]] as const;

/** The app's locale code as `Intl` takes it: it throws on `pt_br` and `zh_cn`. */
export const intlLocale = (locale?: string): string | undefined => locale?.replace("_", "-");

/** A long name in two parts, to shorten in the middle: the end and extension stay readable. */
export const splitName = (name: string): [string, string] => {
  // Whole characters as people see them, so an accent or emoji is never cut apart
  const characters = Array.from(new Intl.Segmenter().segment(name), ({ segment }) => segment);
  const cut = characters.length > 24 ? characters.length - 10 : characters.length;
  return [characters.slice(0, cut).join(""), characters.slice(cut).join("")];
};

/** 1.8 MB, 184 KB. A size that would round to 1,000 of a unit moves up to the next one. */
export const formatSize = (size: number, locale?: string): string => {
  for (const [unit, divisor] of sizeUnits) {
    const value = size / divisor;
    const digits = unit !== "KB" && value < 10 ? 1 : 0;
    let shown = Number(value.toFixed(digits));
    if (unit === "KB" && size > 0) shown = Math.max(1, shown);
    if (shown < 1000 || unit === "GB") return `${shown.toLocaleString(intlLocale(locale), { maximumFractionDigits: digits })} ${unit}`;
  }
  throw new Error("unreachable: the largest unit always returns");
};

const time = ({ createdAt }: Attachment) => new Date(createdAt).getTime() || 0;

export const newestFirst = (attachments: readonly Attachment[]): Attachment[] =>
  [...attachments].sort((a, b) => time(b) - time(a));

/** The attachments added with one comment. */
export const commentAttachments = (card: Pick<Card, "attachments">, commentId: string): Attachment[] =>
  (card.attachments ?? []).filter((attachment) => attachment.commentId === commentId);

/** Every stored file the boards use, once each, with its size. */
const storedFiles = (boards: readonly Board[]) => {
  const files = new Map<string, number>();
  for (const board of boards) {
    for (const column of board.columns) {
      for (const card of column.cards) {
        for (const { fileId, size } of card.attachments ?? []) if (fileId) files.set(fileId, size ?? 0);
      }
    }
  }
  return files;
};

export const usedFileIds = (boards: readonly Board[]): Set<string> => new Set(storedFiles(boards).keys());

/** How much space the boards' files take. */
export const attachmentBytes = (boards: readonly Board[]): number =>
  [...storedFiles(boards).values()].reduce((sum, size) => sum + size, 0);
