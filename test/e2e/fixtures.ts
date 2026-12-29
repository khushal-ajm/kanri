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

import { test as base, expect, type Page } from "@playwright/test";

export type SavedData = Record<string, unknown>;

/** The app data folder the stub reports, as Tauri's path API resolves it on macOS. */
export const appDataDir = "/Users/me/Library/Application Support/tech.trobonox.kanri";

/** Installed macOS app resource folder; `resolveResource("kanri-agent.js")` resolves under here. */
const installedResourceDir = "/Applications/Kanri.app/Contents/Resources";

const card = (id: string, name: string, extra: object = {}) => ({ id, name, tasks: [], tags: [], ...extra });

export const sampleData = (): SavedData => ({
  boards: [
    {
      id: "launch",
      title: "Product Launch",
      createdAt: "2026-11-01T09:00:00.000Z",
      lastEdited: "2026-12-10T09:00:00.000Z",
      globalTags: [],
      columns: [
        { id: "todo", title: "Backlog", cards: [card("c1", "Write pricing page copy", { number: 1 }), card("c2", "Explore offline sync", { number: 2 })] },
        { id: "doing", title: "In Progress", cards: [card("c3", "Fix import crash", { color: "bg-red-600", number: 3 })] },
      ],
    },
    { id: "reading", title: "Reading List", createdAt: "2026-11-02T09:00:00.000Z", lastEdited: "2026-12-12T09:00:00.000Z", columns: [] },
    { id: "home", title: "Home Renovation", createdAt: "2026-11-03T09:00:00.000Z", lastEdited: "2026-12-01T09:00:00.000Z", columns: [] },
  ],
  pins: [{ id: "launch", title: "Product Launch" }],
  lastCardNumber: 3,
});

type Dialog = { message: string; buttons?: string | { OkCancelCustom: [string, string] } };

type StubOptions = {
  saved: SavedData;
  /** Commands, or keys of saved data, that fail when they are read. */
  failing: string[];
  /** File contents by path. The open dialog picks all of them, and any files the app wrote, unless `picks` is set. */
  files: Record<string, string>;
  /** The paths the open dialog picks. */
  picks: string[] | null;
  /** The operating system Kanri reports, as `@tauri-apps/plugin-os` names it. */
  platform: "macos" | "linux" | "windows";
};

/** Stands in for the Tauri backend. Saved data lives in localStorage, so it survives reloads. */
const installTauriStub = ({ saved: initial, failing, files, picks, platform, appDataDir }: StubOptions & { appDataDir: string }) => {
  const key = "tauri-stub";
  const data: Record<string, unknown> = JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  const persist = () => localStorage.setItem(key, JSON.stringify(data));
  persist();
  // Files the app saves, kept in localStorage so they can be imported after a reload
  const writtenKey = "tauri-stub-written";
  const dialogsKey = "tauri-stub-dialogs";
  const written = (): Record<string, string> => JSON.parse(localStorage.getItem(writtenKey) ?? "{}");
  const allFiles = () => ({ ...files, ...written() });
  let callbackId = 0;
  const callbacks = new Map<number, (event: unknown) => void>();
  const listeners: Record<string, number[]> = {};
  const emitted: { event: string; payload: unknown }[] = [];
  const replies = new Map<string, (result: unknown) => void>();
  let agentRequestId = 0;
  const opened: string[] = [];
  const openFiles: Uint8Array[] = [];

  // Plays Kanri's socket relay: delivers an agent request to the page as an event and waits for the reply event
  const agent = {
    emitted,
    request: async (tool: string, args: unknown, agentName?: string) => {
      const id = `e2e-${++agentRequestId}`;
      const reply = new Promise((resolve) => replies.set(id, resolve));
      while (!listeners["agent://request"]?.length) await new Promise((resolve) => setTimeout(resolve, 20));
      for (const handler of listeners["agent://request"] ?? []) {
        callbacks.get(handler)?.({ event: "agent://request", id: 0, payload: { id, tool, arguments: args, agent: agentName } });
      }
      return reply;
    },
    /** Sends an event from Kanri's Rust side to the page's listeners. */
    deliver: async (event: string, payload: unknown) => {
      while (!listeners[event]?.length) await new Promise((resolve) => setTimeout(resolve, 20));
      for (const handler of listeners[event] ?? []) callbacks.get(handler)?.({ event, id: 0, payload });
    },
  };

  const storeCommands: Record<string, (args: { key: string; value?: unknown }) => unknown> = {
    load: () => 1,
    get_store: () => 1,
    get: ({ key }) => {
      if (failing.includes(key)) throw new Error(`Could not read ${key}`);
      // A copy, as in Tauri, so the app cannot change saved data without saving
      return [structuredClone(data[key] ?? null), key in data];
    },
    set: ({ key, value }) => {
      data[key] = value === undefined ? null : JSON.parse(JSON.stringify(value));
      persist();
    },
    has: ({ key }) => key in data,
    reset: () => {
      for (const name of Object.keys(data)) Reflect.deleteProperty(data, name);
      persist();
    },
  };

  Object.assign(window, {
    __KANRI_AGENT__: agent,
    __KANRI_OPENED__: opened,
    __TAURI_OS_PLUGIN_INTERNALS__: {
      platform, os_type: platform, family: platform === "windows" ? "windows" : "unix", arch: "aarch64", version: "15", eol: "\n", exe_extension: "",
    },
    __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    __TAURI_INTERNALS__: {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
      transformCallback: (callback: (event: unknown) => void) => {
        callbacks.set(++callbackId, callback);
        return callbackId;
      },
      unregisterCallback: () => {},
      convertFileSrc: (path: string) => path,
      invoke: async (
        command: string,
        args: { key: string; value?: unknown; path?: string; directory?: number },
        options?: { headers: Record<string, string> },
      ) => {
        if (failing.includes(command)) throw new Error(`${command} failed`);
        const [plugin, name] = command.split("|") as [string, string];
        if (plugin === "plugin:store") return storeCommands[name]?.(args) ?? null;
        if (command === "plugin:autostart|is_enabled") return false;
        if (command === "plugin:path|resolve_directory") {
          // `resolveResource` → `BaseDirectory.Resource` (11) with `path`; `appDataDir` → `AppData` (14).
          if (args.directory === 11) return args.path ? `${installedResourceDir}/${args.path}` : installedResourceDir;
          if (args.directory === 14) return appDataDir;
          return appDataDir;
        }
        if (command === "plugin:path|join") return (args as unknown as { paths: string[] }).paths.join("/");
        if (command === "plugin:dialog|message") {
          const { message, buttons } = args as unknown as Dialog;
          localStorage.setItem(dialogsKey, JSON.stringify([...JSON.parse(localStorage.getItem(dialogsKey) ?? "[]"), { message, buttons }]));
          // Only after `acceptDialogs`; a question is otherwise answered no
          if (!localStorage.getItem("tauri-stub-accept")) return null;
          if (buttons === "YesNo") return "Yes";
          return typeof buttons === "object" && "OkCancelCustom" in buttons ? buttons.OkCancelCustom[0] : null;
        }
        const nextPicks = localStorage.getItem("tauri-stub-picks");
        if (command === "plugin:dialog|open" && nextPicks) {
          const chosen: string[] = JSON.parse(nextPicks);
          return (args as unknown as { options: { multiple?: boolean } }).options.multiple ? chosen : chosen[0];
        }
        if (command === "plugin:dialog|open" && picks) {
          return (args as unknown as { options: { multiple?: boolean } }).options.multiple ? picks : picks[0];
        }
        if (command === "plugin:dialog|open") return Object.keys(allFiles()).length > 0 ? Object.keys(allFiles()) : null;
        if (command === "plugin:dialog|save") return "/tmp/export.json";
        if (command === "plugin:fs|read_text_file") return [...new TextEncoder().encode(allFiles()[args.path ?? ""])];
        if (command === "plugin:fs|write_text_file") {
          const path = decodeURIComponent(options!.headers.path!);
          const text = new TextDecoder().decode(args as unknown as Uint8Array);
          localStorage.setItem(writtenKey, JSON.stringify({ ...written(), [path]: text }));
          return null;
        }
        if (command === "plugin:event|listen") {
          const { event, handler } = args as unknown as { event: string; handler: number };
          (listeners[event] ??= []).push(handler);
          return handler;
        }
        if (command === "plugin:event|emit") {
          const { event, payload } = args as unknown as { event: string; payload: { id: string; result: unknown } };
          emitted.push({ event, payload });
          if (event === "agent://reply") replies.get(payload.id)?.(payload.result);
          return null;
        }
        if (plugin === "plugin:event") return 1;
        if (plugin === "plugin:opener") {
          const { path, url, paths } = args as unknown as { path?: string; url?: string; paths?: string[] };
          opened.push(path ?? url ?? paths![0]!);
          return null;
        }
        if (plugin === "plugin:fs") {
          const stored = written();
          const all: Record<string, string> = allFiles();
          const save = () => localStorage.setItem(writtenKey, JSON.stringify(stored));
          const { path = "", oldPath = "", newPath = "", fromPath = "", toPath = "" } = args as unknown as Record<string, string>;
          const has = (p: string) => p in all || Object.keys(all).some((file) => file.startsWith(`${p}/`));
          const gone = (p: string) => new Error(`failed at ${p}: No such file or directory (os error 2)`);
          // Only recorded, for `madeFolders`: a folder "exists" here only when a file is in it
          if (name === "mkdir" || name === "remove") {
            const made: string[] = JSON.parse(localStorage.getItem("tauri-stub-folders") ?? "[]");
            const left = name === "mkdir" ? [...made, path] : made.filter((folder) => folder !== path && !folder.startsWith(`${path}/`));
            localStorage.setItem("tauri-stub-folders", JSON.stringify(left));
          }
          if (name === "exists") return has(path);
          if (name === "stat") {
            if (!has(path)) throw gone(path);
            return {
              isFile: path in all, isDirectory: !(path in all), isSymlink: false, size: new TextEncoder().encode(all[path]).length,
              mtime: null, atime: null, birthtime: null, readonly: false,
            };
          }
          if (name === "copy_file") {
            if (!(fromPath in all)) throw gone(fromPath);
            stored[toPath] = all[fromPath]!;
            return save();
          }
          if (name === "write_file") {
            const target = decodeURIComponent(options!.headers.path!);
            const { append } = JSON.parse(options!.headers.options ?? "{}") as { append?: boolean };
            stored[target] = (append ? (stored[target] ?? "") : "") + new TextDecoder().decode(args as unknown as Uint8Array);
            return save();
          }
          if (name === "rename" || name === "remove") {
            const from = name === "rename" ? oldPath : path;
            for (const file of Object.keys(stored)) {
              if (file !== from && !file.startsWith(`${from}/`)) continue;
              if (name === "rename") stored[newPath + file.slice(from.length)] = stored[file]!;
              Reflect.deleteProperty(stored, file);
            }
            return save();
          }
          if (name === "read_dir") {
            const names = new Set(Object.keys(all).filter((file) => file.startsWith(`${path}/`)).map((file) => file.slice(path.length + 1).split("/")[0]!));
            return [...names].map((entry) => ({
              name: entry, isDirectory: !(`${path}/${entry}` in all), isFile: `${path}/${entry}` in all, isSymlink: false,
            }));
          }
          if (name === "open") {
            if (!(path in all)) throw gone(path);
            openFiles.push(new TextEncoder().encode(all[path]));
            return openFiles.length - 1;
          }
          if (name === "read") {
            const { rid, len } = args as unknown as { rid: number; len: number };
            const chunk = openFiles[rid]!.slice(0, len);
            openFiles[rid] = openFiles[rid]!.slice(len);
            // As Rust replies: the bytes, then how many there are as 8 bytes
            const count = new Uint8Array(8);
            new DataView(count.buffer).setUint32(4, chunk.length);
            return [...chunk, ...count];
          }
        }
        return null;
      },
    },
  });
};

type AgentStub = {
  request: (tool: string, args: unknown, agentName?: string) => Promise<unknown>;
  deliver: (event: string, payload: unknown) => Promise<void>;
  emitted: { event: string; payload: unknown }[];
};

/**
 * Sends an agent tool request into the page, as Kanri's socket relay does, and returns the tool result.
 * `agentName` is the MCP client name the helper forwards, such as claude-code.
 */
export const agentRequest = (page: Page, tool: string, args: unknown = {}, agentName?: string) =>
  page.evaluate(
    ([tool, args, agentName]) =>
      (window as unknown as { __KANRI_AGENT__: AgentStub }).__KANRI_AGENT__.request(tool as string, args, agentName as string | undefined),
    [tool, args, agentName] as const,
  ) as Promise<{ content: { type: string; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean }>;

/** The events the page has sent to Kanri's Rust side, oldest first. */
export const emittedEvents = (page: Page) =>
  page.evaluate(() => (window as unknown as { __KANRI_AGENT__: AgentStub }).__KANRI_AGENT__.emitted);

/** Sends an event into the page as Kanri's Rust side does, once the page listens for it. */
export const deliverEvent = (page: Page, event: string, payload: unknown) =>
  page.evaluate(
    ([event, payload]) => (window as unknown as { __KANRI_AGENT__: AgentStub }).__KANRI_AGENT__.deliver(event as string, payload),
    [event, payload] as const,
  );

export const savedData = (page: Page): Promise<SavedData> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tauri-stub") ?? "{}"));

/**
 * Does something that ends in the app reloading itself, such as an import, and waits for that.
 * The page can show the result before it reloads, and reading saved data during the reload fails.
 */
export const untilReloaded = async (page: Page, action: () => Promise<unknown>) => {
  const reloaded = page.waitForEvent("load");
  await action();
  await reloaded;
};

/** Every message and question shown so far, oldest first. They outlast reloads. */
export const dialogMessages = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem("tauri-stub-dialogs") ?? "[]") as { message: string }[]).map((dialog) => dialog.message));

/** Answers yes to every question asked from now on. */
export const acceptDialogs = (page: Page) => page.evaluate(() => localStorage.setItem("tauri-stub-accept", "yes"));

/** What the open dialog picks from now on, in place of `picks`. */
export const pickNext = (page: Page, paths: string[]) =>
  page.evaluate((paths) => localStorage.setItem("tauri-stub-picks", JSON.stringify(paths)), paths);

/** The folders the app has made and not removed since. */
export const madeFolders = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tauri-stub-folders") ?? "[]") as string[]);

/** Every file the app has written, by path. */
export const writtenFiles = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tauri-stub-written") ?? "{}") as Record<string, string>);

/** Kanri's copies of attached files, by path below the attachments folder. */
export const storedFiles = (page: Page) =>
  page.evaluate((root) => {
    const written: Record<string, string> = JSON.parse(localStorage.getItem("tauri-stub-written") ?? "{}");
    return Object.fromEntries(
      Object.entries(written).filter(([path]) => path.startsWith(root)).map(([path, text]) => [path.slice(root.length), text]),
    );
  }, `${appDataDir}/attachments/`);

/** Paths and addresses opened or shown outside Kanri since the page loaded. */
export const openedOutside = (page: Page) =>
  page.evaluate(() => (window as unknown as { __KANRI_OPENED__: string[] }).__KANRI_OPENED__);

export const test = base.extend<StubOptions & { pageErrors: string[] }>({
  // eslint-disable-next-line no-empty-pattern
  saved: [async ({}, use) => use(sampleData()), { option: true }],
  failing: [[], { option: true }],
  files: [{}, { option: true }],
  picks: [null, { option: true }],
  platform: ["macos", { option: true }],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page, saved, failing, files, picks, platform }, use) => {
    await page.addInitScript(installTauriStub, { saved, failing, files, picks, platform, appDataDir });
    await use(page);
  },
});

export { expect };
