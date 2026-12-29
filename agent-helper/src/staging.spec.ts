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

// @vitest-environment node

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hasStreamName, openResolved, projectFolder, stageAttachments } from "./staging";

let base: string;
let project: string;
let outside: string;
let dataDir: string;
const incoming = () => (existsSync(join(dataDir, "attachments", "incoming")) ? readdirSync(join(dataDir, "attachments", "incoming")) : []);
const stage = (items: Parameters<typeof stageAttachments>[0]) => stageAttachments(items, { dataDir, project, temporary: [] });

beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "kanri-staging-")));
  [project, outside, dataDir] = ["project", "outside", "data"].map((name) => join(base, name)) as [string, string, string];
  for (const folder of [project, outside, dataDir]) mkdirSync(folder);
  writeFileSync(join(project, "shot.png"), "pixels");
  writeFileSync(join(outside, "plan.pdf"), "plan");
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

it("copies a file and passes on its staging ID, never its path", async () => {
  const { attachments } = await stage([{ path: "shot.png", name: "Before" }, { url: "https://example.com" }]);
  expect(attachments).toEqual([
    { stagingId: expect.stringMatching(/^[a-f0-9]{32}$/), fileName: "shot.png", name: "Before", size: 6, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) },
    { url: "https://example.com" },
  ]);
  const { stagingId } = attachments[0] as { stagingId: string };
  expect(readFileSync(join(dataDir, "attachments", "incoming", stagingId, "shot.png"), "utf8")).toBe("pixels");
});

it("deletes what it staged when asked", async () => {
  const { discard } = await stage([{ path: "shot.png" }]);
  await discard();
  expect(incoming()).toEqual([]);
});

describe("refuses, saving nothing", () => {
  const refused = async (path: string, message: string) => {
    await expect(stage([{ path: "shot.png" }, { path }])).rejects.toThrow(message);
    await expect(stage([{ path }])).rejects.toThrow("Nothing was saved");
    expect(incoming()).toEqual([]);
  };

  it("a missing file", () => refused("gone.png", "attachments[1]: no file at"));
  it("a folder", () => {
    mkdirSync(join(project, "build"));
    return refused("build", "is a folder");
  });
  it("a file outside the allowed folders", () => refused(join(outside, "plan.pdf"), "outside your project"));
  it("a path that climbs out", () => refused("../outside/plan.pdf", "outside your project"));
  it.skipIf(process.platform === "win32")("a link that leads outside", () => {
    symlinkSync(join(outside, "plan.pdf"), join(project, "innocent.pdf"));
    return refused("innocent.pdf", "outside your project");
  });
  it.each([".env", ".env.local", "server.pem", "id_rsa", ".npmrc", "credentials.json"])("likely secrets: %s", (name) => {
    writeFileSync(join(project, name), "secret");
    return refused(name, "looks like it holds secrets");
  });
  it("files in folders that hold secrets", () => {
    mkdirSync(join(project, ".git"));
    writeFileSync(join(project, ".git", "config"), "token");
    return refused(".git/config", "looks like it holds secrets");
  });
});

it("names the secret by what the agent asked for", async () => {
  writeFileSync(join(project, ".env"), "secret");
  await expect(stage([{ path: ".env" }])).rejects.toThrow(".env looks like it holds secrets");
});

describe("refuses likely secrets however they are reached", () => {
  const refused = async (path: string) => {
    await expect(stage([{ path }])).rejects.toThrow("looks like it holds secrets");
    expect(incoming()).toEqual([]);
  };
  const file = (...parts: string[]) => {
    mkdirSync(join(project, ...parts.slice(0, -1)), { recursive: true });
    writeFileSync(join(project, ...parts), "secret");
  };

  it.each([".SSH", ".Aws", ".GnuPG", ".Git"])("in a folder spelled %s", (folder) => {
    file(folder, "notes.txt");
    return refused(`${folder}/notes.txt`);
  });
  it.skipIf(process.platform === "win32")("through a link named like a secret", () => {
    symlinkSync(join(project, "shot.png"), join(project, ".env"));
    return refused(".env");
  });
  it.skipIf(process.platform === "win32")("through a link named like a secrets folder", () => {
    file("docs", "notes.txt");
    symlinkSync(join(project, "docs"), join(project, ".ssh"));
    return refused(".ssh/notes.txt");
  });
  it.skipIf(process.platform === "win32")("through a link into a secrets folder", () => {
    file(".ssh", "config");
    symlinkSync(join(project, ".ssh", "config"), join(project, "notes.txt"));
    return refused("notes.txt");
  });
});

it("refuses everything in Kanri's data folder", async () => {
  const inside = join(project, "kanri-data");
  mkdirSync(inside);
  writeFileSync(join(inside, ".kanri.dat"), "boards");
  const staging = stageAttachments([{ path: "kanri-data/.kanri.dat" }], { dataDir: inside, project, temporary: [] });
  await expect(staging).rejects.toThrow("Kanri's own data");
});

// Only where the disk ignores case
it.skipIf(!existsSync(__filename.toUpperCase()))("refuses Kanri's data folder spelled in another case", async () => {
  const inside = join(project, "kanri-data");
  mkdirSync(inside);
  writeFileSync(join(inside, ".kanri.dat"), "boards");
  const staging = stageAttachments([{ path: "KANRI-DATA/.kanri.dat" }], { dataDir: inside, project, temporary: [] });
  await expect(staging).rejects.toThrow("Kanri's own data");
});

describe("opening a resolved path", () => {
  const platforms = process.platform === "darwin" ? (["darwin", "win32"] as const) : ([process.platform, "win32"] as const);

  it.each(platforms)("opens a normal file (%s)", async (platform) => {
    const handle = await openResolved(join(project, "shot.png"), platform);
    expect(await handle.readFile("utf8")).toBe("pixels");
    await handle.close();
  });

  // As when a parent is swapped for a link after the path was resolved
  it.skipIf(process.platform === "win32").each(platforms)("refuses a path through a linked folder (%s)", async (platform) => {
    symlinkSync(outside, join(project, "sub"));
    await expect(openResolved(join(project, "sub", "plan.pdf"), platform)).rejects.toThrow();
  });

  it.skipIf(process.platform === "linux")("refuses on Linux when it can't ask which file it opened", async () => {
    await expect(openResolved(join(project, "shot.png"), "linux")).rejects.toThrow();
  });
});

it("spots a Windows data stream in a path", () => {
  expect(hasStreamName("C:\\work\\key.pem::$DATA", "win32")).toBe(true);
  expect(hasStreamName("C:\\work\\notes.txt:hidden", "win32")).toBe(true);
  expect(hasStreamName("C:\\work\\notes.txt", "win32")).toBe(false);
  expect(hasStreamName("\\\\server\\share\\notes.txt", "win32")).toBe(false);
  expect(hasStreamName("/work/12:00.png", "darwin")).toBe(false);
});

it("accepts files in a temporary folder", async () => {
  const { attachments } = await stageAttachments([{ path: join(outside, "plan.pdf") }], { dataDir, project: null, temporary: [outside] });
  expect(attachments).toMatchObject([{ fileName: "plan.pdf" }]);
});

it("never treats a whole disk or home folder as the project", () => {
  expect(projectFolder({ CLAUDE_PROJECT_DIR: "/work/app" }, "/", "/home/me")).toBe("/work/app");
  expect(projectFolder({}, "/work/app", "/home/me")).toBe("/work/app");
  expect(projectFolder({}, "/", "/home/me")).toBeNull();
  expect(projectFolder({}, "/home/me", "/home/me")).toBeNull();
  expect(projectFolder({ CLAUDE_PROJECT_DIR: "/home/me" }, "/work", "/home/me")).toBeNull();
  expect(projectFolder({}, "/home", "/home/me")).toBeNull();
});

// Only where the disk ignores case
it.skipIf(!existsSync(homedir().toUpperCase()))("knows the home folder and its parents in another letter case", () => {
  expect(projectFolder({ CLAUDE_PROJECT_DIR: homedir().toUpperCase() }, "/", homedir())).toBeNull();
  expect(projectFolder({ CLAUDE_PROJECT_DIR: join(homedir(), "..").toUpperCase() }, "/", homedir())).toBeNull();
});

it.skipIf(process.platform !== "darwin")("knows the home folder by its path on the data volume", () => {
  const volume = "/System/Volumes/Data";
  for (const folder of [volume + homedir(), join(volume + homedir(), ".."), volume]) {
    expect(projectFolder({ CLAUDE_PROJECT_DIR: folder }, "/", homedir()), folder).toBeNull();
  }
});

it.skipIf(process.platform === "win32")("sees through a link to the home folder", () => {
  symlinkSync(outside, join(base, "home-link"));
  expect(projectFolder({ CLAUDE_PROJECT_DIR: join(base, "home-link") }, "/", outside)).toBeNull();
});
