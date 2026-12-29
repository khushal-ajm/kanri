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

type StubOptions = {
  saved: SavedData;
  /** Commands, or keys of saved data, that fail when they are read. */
  failing: string[];
  /** File contents by path. The open dialog picks all of them, and any files the app wrote. */
  files: Record<string, string>;
  /** The operating system Kanri reports, as `@tauri-apps/plugin-os` names it. */
  platform: "macos" | "linux" | "windows";
};

/** Stands in for the Tauri backend. Saved data lives in localStorage, so it survives reloads. */
const installTauriStub = ({ saved: initial, failing, files, platform, appDataDir }: StubOptions & { appDataDir: string }) => {
  const key = "tauri-stub";
  const data: Record<string, unknown> = JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  const persist = () => localStorage.setItem(key, JSON.stringify(data));
  persist();
  // Files the app saves, kept in localStorage so they can be imported after a reload
  const writtenKey = "tauri-stub-written";
  const written = (): Record<string, string> => JSON.parse(localStorage.getItem(writtenKey) ?? "{}");
  const allFiles = () => ({ ...files, ...written() });
  let callbackId = 0;
  const callbacks = new Map<number, (event: unknown) => void>();
  const listeners: Record<string, number[]> = {};
  const emitted: { event: string; payload: unknown }[] = [];
  const replies = new Map<string, (result: unknown) => void>();
  let agentRequestId = 0;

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

export const test = base.extend<StubOptions & { pageErrors: string[] }>({
  // eslint-disable-next-line no-empty-pattern
  saved: [async ({}, use) => use(sampleData()), { option: true }],
  failing: [[], { option: true }],
  files: [{}, { option: true }],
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
  page: async ({ page, saved, failing, files, platform }, use) => {
    await page.addInitScript(installTauriStub, { saved, failing, files, platform, appDataDir });
    await use(page);
  },
});

export { expect };
