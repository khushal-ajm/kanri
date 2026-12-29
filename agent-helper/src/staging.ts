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

// Checks the files an agent wants to attach and copies them to where Kanri
// picks them up. The helper runs outside the agent's sandbox, so it only
// takes files from the project and temporary folders: to attach anything
// else, the agent must copy it there with its own permissions.

import { createHash, randomUUID } from "node:crypto";
import { constants, createWriteStream, realpathSync, statSync } from "node:fs";
import { mkdir, open, readlink, realpath, rm, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, parse, relative, resolve, sep, win32 } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { AttachmentInput, StagedAttachment } from "../../agent/attachment-input";
import { cleanFileName } from "../../utils/attachments";

/** Why a file can't be attached, for the agent to read. */
export class StagingError extends Error {}

export interface StagingOptions {
  /** Kanri's app data folder. */
  dataDir: string;
  /**
   * The agent's project folder, or null when it isn't known. It and the temporary folders must be
   * real paths resolved when the helper started, and are never resolved again: an agent that can
   * write to such a path could put a link to any folder there.
   */
  project: string | null;
  temporary: string[];
}

// Hard links aren't refused: sandboxes block making links to files they can't
// read, and package managers such as pnpm use them.
const secretFile = /^(\.env.*|.*\.(pem|key|p12)|id_(rsa|ed25519).*|\.npmrc|\.netrc|credentials.*)$/i;
const secretFolders = new Set([".ssh", ".aws", ".gnupg", ".git"]);

/** Whether a path, as written, is or goes through something that likely holds secrets. */
const looksSecret = (path: string) =>
  secretFile.test(basename(path)) || path.split(sep).some((part) => secretFolders.has(part.toLowerCase()));

const isInside = (folder: string, path: string) => {
  const way = relative(folder, path);
  return way !== "" && way !== ".." && !way.startsWith(`..${sep}`) && !isAbsolute(way);
};

const followed = (path: string) => {
  try {
    return realpathSync.native(path);
  } catch {
    return resolve(path);
  }
};

/** Which file or folder a path leads to, however it is spelled, or null when there is none. */
const identity = (path: string) => {
  try {
    const { dev, ino } = statSync(path, { bigint: true });
    return `${dev}:${ino}`;
  } catch {
    return null;
  }
};

/** A path and each of its parents. */
const andParents = (path: string): string[] => (dirname(path) === path ? [path] : [path, ...andParents(dirname(path))]);

/** Whether two paths are written the same or lead to the same place, whatever the letter case or route. */
const isSamePlace = (a: string, b: string) => a === b || (identity(a) !== null && identity(a) === identity(b));

/** The project folder's real path, unless that would allow the whole disk or home folder. */
export const projectFolder = (env: Record<string, string | undefined>, cwd = process.cwd(), home = homedir()): string | null => {
  const folder = followed(resolve(env.CLAUDE_PROJECT_DIR || cwd));
  const own = followed(home);
  // The last is macOS's other path to the home folder, whose parents hold the whole data volume
  const tooWide = [resolve(home), own, join("/System/Volumes/Data", own)].flatMap(andParents);
  return folder === parse(folder).root || tooWide.some((path) => isSamePlace(folder, path)) ? null : folder;
};

/** Whether a Windows path names an alternate data stream, as key.pem::$DATA does. */
export const hasStreamName = (path: string, platform: NodeJS.Platform) =>
  platform === "win32" && path.slice(win32.parse(path).root.length).includes(":");

/** macOS's flag to refuse a link anywhere in a path; Node has no name for it. */
const noFollowAny = 0x20000000;

/**
 * Opens a path whose links are already resolved, and makes sure that the file
 * opened is the one at that path: a folder in it may have been swapped for a
 * link since it was judged.
 */
export const openResolved = async (path: string, platform: NodeJS.Platform = process.platform) => {
  // Not waiting on a pipe swapped in; macOS refuses noFollowAny together with O_NOFOLLOW
  const noFollow = platform === "darwin" ? noFollowAny : (constants.O_NOFOLLOW ?? 0);
  const handle = await open(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | noFollow);
  if (platform === "darwin") return handle;
  try {
    let same: boolean;
    if (platform === "linux") {
      same = (await readlink(`/proc/self/fd/${handle.fd}`)) === path;
    } else {
      // Windows can't say which file a handle has, so this only narrows the race: two swaps could still pass
      const [opened, again, there] = await Promise.all([handle.stat({ bigint: true }), realpath(path), stat(path, { bigint: true })]);
      same = again === path && there.dev === opened.dev && there.ino === opened.ino;
    }
    if (!same) throw new Error(`${path} changed while it was opened`);
    return handle;
  } catch (error) {
    await handle.close();
    throw error;
  }
};

/**
 * The real paths of the temporary folders that exist. macOS has two: its own
 * per-user folder, and /tmp, where Claude Code keeps screenshots.
 */
export const temporaryFolders = (platform: NodeJS.Platform): string[] =>
  (platform === "win32" ? [tmpdir()] : [tmpdir(), "/tmp"]).flatMap((folder) => {
    try {
      return [realpathSync.native(folder)];
    } catch {
      return [];
    }
  });

const real = (path: string) => realpath(path).catch(() => null);

const stageFile = async (path: string, name: string | undefined, { dataDir, project, temporary }: StagingOptions) => {
  const wanted = resolve(project ?? temporary[0] ?? tmpdir(), path);
  if (hasStreamName(wanted, process.platform)) {
    throw new StagingError(`${wanted} names a data stream inside a file. Attach the file itself. Nothing was saved.`);
  }
  // Links are resolved first, so what is judged is what would be copied
  const source = await real(wanted);
  if (!source) throw new StagingError(`no file at ${wanted}. Nothing was saved.`);

  if (![project, ...temporary].some((folder) => folder !== null && isInside(folder, source))) {
    throw new StagingError(
      `${source} is outside your project and the temporary folders. Nothing was saved. Copy it into the project if you may read it, or ask the user to attach it.`,
    );
  }
  // All of it, board data included. So a custom KANRI_SOCKET directly in /tmp makes all of /tmp refused
  const data = (await real(dataDir)) ?? dataDir;
  if (andParents(source).some((folder) => isSamePlace(folder, data))) {
    throw new StagingError(`${basename(wanted)} is in Kanri's own data folder, which can't be attached from. Nothing was saved.`);
  }
  // The path as given counts too: a link named .env, or one through .ssh
  if (looksSecret(wanted) || looksSecret(source)) {
    throw new StagingError(`${basename(wanted)} looks like it holds secrets, so Kanri won't attach it. Nothing was saved. Ask the user instead of renaming it.`);
  }

  const handle = await openResolved(source).catch((error: NodeJS.ErrnoException) => {
    throw new StagingError(error.code === "EISDIR" ? `${basename(source)} is a folder. Attach files. Nothing was saved.` : `Kanri couldn't read ${source}. Nothing was saved.`);
  });
  const stagingId = randomUUID().replaceAll("-", "");
  const folder = join(dataDir, "attachments", "incoming", stagingId);
  try {
    const info = await handle.stat();
    if (info.isDirectory()) throw new StagingError(`${basename(source)} is a folder. Attach files. Nothing was saved.`);
    if (!info.isFile()) throw new StagingError(`${basename(source)} is not a regular file. Nothing was saved.`);

    const fileName = cleanFileName(basename(source));
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const hash = createHash("sha256");
    let size = 0;
    const measure = new Transform({
      transform(chunk: Buffer, _encoding, next) {
        hash.update(chunk);
        size += chunk.length;
        next(null, chunk);
      },
    });
    await pipeline(handle.createReadStream({ autoClose: false }), measure, createWriteStream(join(folder, fileName), { flags: "wx", mode: 0o600 }));
    return { stagingId, fileName, ...(name ? { name } : {}), size, sha256: hash.digest("hex") };
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    if (error instanceof StagingError) throw error;
    const full = (error as NodeJS.ErrnoException).code === "ENOSPC";
    throw new StagingError(`${full ? "there isn't enough disk space to copy" : "Kanri couldn't copy"} ${basename(source)}. Nothing was saved.`);
  } finally {
    await handle.close();
  }
};

/** Stages every file, or none. */
export const stageAttachments = async (items: readonly AttachmentInput[], options: StagingOptions) => {
  const attachments: StagedAttachment[] = [];
  const discard = async () => {
    for (const item of attachments) {
      // A copy that can't be deleted must not fail a call that succeeded; Kanri clears it when it starts
      if ("stagingId" in item) await rm(join(options.dataDir, "attachments", "incoming", item.stagingId), { recursive: true, force: true }).catch(() => {});
    }
  };
  for (const [index, { path, url, name }] of items.entries()) {
    try {
      attachments.push(path === undefined ? { url: url!, ...(name ? { name } : {}) } : await stageFile(path, name, options));
    } catch (error) {
      await discard();
      throw error instanceof StagingError ? new StagingError(`attachments[${index}]: ${error.message}`) : error;
    }
  }
  return { attachments, discard };
};
