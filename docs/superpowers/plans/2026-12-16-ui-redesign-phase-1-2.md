# UI redesign, phases 1 and 2: foundation and sidebar

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Kanri readable themes, well-behaved dialogs and a labelled sidebar, with tests that protect saved boards.

**Architecture:** Each theme becomes one set of tokens, turned into the CSS variables that existing components already use, so unchanged screens pick up the new colours. The layout waits for saved data before showing any page. Every dialog shares one `Modal.vue`, and every new board goes through one store action.

**Tech Stack:** Nuxt 4, Vue 3.5, Pinia 3, Tailwind 3.4, radix-vue 1.9, Vitest 3.2.4, Playwright 1.49.1.

**Spec:** `docs/superpowers/specs/2026-12-16-ui-redesign-design.md`

## Global Constraints

- This is a personal fork. Never open a pull request to upstream.
- Work on the branch `ui-redesign`, not on `main`.
- Saved boards must keep loading unchanged. Never write `boards` to the Tauri store outside `stores/boards.ts`.
- Every source file keeps or gets the SPDX header. Files that cannot hold comments get a `.license` file beside them.
- New text goes in `i18n/locales/en.json` only. Other languages fall back to English.
- Use the theme's CSS variables, not fixed Tailwind colours.
- Text contrast is at least 4.5:1 in the built-in themes.
- Animations last 120ms or 180ms and stop when the Animations setting is off or the system asks for reduced motion.
- `pnpm lint` edits files. Use `pnpm exec eslint <path>` to check without editing.

## Before you start

`pnpm` must be on your PATH. If `pnpm --version` fails, run `corepack enable pnpm`.

```bash
git switch -c ui-redesign
pnpm install --frozen-lockfile
pnpm exec playwright install chromium webkit
```

**Code blocks.** "Create" and "Replace all of" give a whole file. "Patch" gives a diff against the previous task; lines starting with `-` go and lines starting with `+` arrive.

**Browser tests** run the interface in a normal browser with a stand-in for Tauri, so they do not need Rust. Playwright starts its own server on port 3477.

## What is left for later

Card tints and the undo toast come with the board in phase 3, since nothing uses them before then. The sidebar's Search entry arrives with the quick switcher in phase 6. The board, card editor, Home and Settings keep their current layout here and only pick up the new colours and font.

## File map

| File | Job |
| --- | --- |
| `utils/contrast.ts` | Colour arithmetic: contrast, mixing, making text readable |
| `utils/themeTokens.ts` | Turns a theme into tokens, and tokens into CSS variables |
| `layouts/default.vue` | Loads saved data, applies the theme, places the sidebar |
| `composables/useModalStack.ts` | Knows which open dialog is on top |
| `components/Modal.vue` | Focus, Escape, Enter and outside clicks for every dialog |
| `components/NewBoardForm.vue` | Name and columns form, reused by first run in phase 5 |
| `components/Sidebar.vue`, `SidebarItem.vue`, `PinnedItem.vue` | The sidebar and its rows |
| `test/e2e/fixtures.ts` | Stand-in for Tauri, and sample boards |

---

### Task 1: Tests that run

**Files:**
- Create: `playwright.config.ts`
- Create: `test/e2e/data.spec.ts`
- Create: `test/e2e/fixtures.ts`
- Create: `test/e2e/global-setup.ts`
- Modify: `.gitignore`
- Modify: `package.json`
- Modify: `utils/colorUtils.spec.ts`
- Modify: `vitest.config.ts`
- Delete: `pages/index.spec.ts`
- Delete: `test/setup.ts`

**Interfaces:**
- Produces: `pnpm test`, `pnpm test:e2e`; from `test/e2e/fixtures.ts`: `test` (with a `saved` option holding the starting data), `expect`, `sampleData(): SavedData`, `savedData(page): Promise<SavedData>`.

The two deleted files need Nuxt's own test environment and have never run here. The browser tests cover the same ground. Ten old assertions in `colorUtils.spec.ts` expect errors that commit `739caea` deliberately replaced with fallback colours, so they change to match.

- [ ] **Step 1: Add the packages, scripts and settings**

Patch `package.json`:

````diff
--- a/package.json
+++ b/package.json
@@ -15,13 +15,16 @@
     "generate": "nuxt generate",
     "preview": "nuxt preview",
     "lint": "eslint . --fix",
-    "embed-licenses": "node ./scripts/embed-license-reports.js"
+    "embed-licenses": "node ./scripts/embed-license-reports.js",
+    "test": "vitest run",
+    "test:e2e": "playwright test"
   },
   "devDependencies": {
     "@nuxt/eslint": "1.16.0",
     "@nuxt/eslint-config": "1.16.0",
     "@nuxtjs/i18n": "10.4.0",
     "@nuxtjs/tailwindcss": "^6.14.0",
+    "@playwright/test": "1.49.1",
     "@tauri-apps/cli": "2.11.4",
     "@types/node": "25.9.4",
     "@vue/compiler-sfc": "3.5.39",
@@ -30,13 +33,15 @@
     "@vueuse/nuxt": "14.3.0",
     "eslint": "9.39.4",
     "eslint-plugin-tailwindcss": "^3.18.2",
+    "jsdom": "26.1.0",
     "nuxt": "4.2.2",
     "postcss": "^8.4",
     "postcss-custom-properties": "^14.0.4",
     "rollup": "4.55.1",
     "rollup-plugin-license": "^3.0.1",
     "tailwindcss": "3.4.19",
-    "typescript": "5.9.3"
+    "typescript": "5.9.3",
+    "vitest": "3.2.4"
   },
   "dependencies": {
     "@eslint/eslintrc": "3.3.5",
````

Replace all of `vitest.config.ts`:

````ts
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

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("./", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": root, "~": root } },
  test: {
    environment: "jsdom",
    include: ["{utils,stores,composables,types}/**/*.spec.ts"],
  },
});
````

Create `playwright.config.ts`:

````ts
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

import { defineConfig, devices } from "@playwright/test";

const url = "http://127.0.0.1:3477";

export default defineConfig({
  testDir: "./test/e2e",
  globalSetup: "./test/e2e/global-setup.ts",
  // One dev server compiles every page, so parallel runs only slow it down
  workers: 1,
  timeout: 30_000,
  use: { baseURL: url, viewport: { width: 1400, height: 800 } },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1400, height: 800 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1400, height: 800 } } },
  ],
  webServer: {
    command: "npx nuxt dev --port 3477 --host 127.0.0.1",
    url,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
````

Then install, remove the two old files and ignore Playwright's output. `.gitignore` uses Windows line endings, so append to it with this command:

```bash
pnpm install
printf '\r\n\r\n# Playwright output\r\ntest-results\r\nplaywright-report\r\n' >> .gitignore
git rm pages/index.spec.ts test/setup.ts
```

- [ ] **Step 2: Run the unit tests and see the ten outdated assertions fail**

Run: `pnpm test`
Expected: 10 failed, 16 passed, all in `utils/colorUtils.spec.ts`.

- [ ] **Step 3: Correct those assertions**

Patch `utils/colorUtils.spec.ts`:

````diff
--- a/utils/colorUtils.spec.ts
+++ b/utils/colorUtils.spec.ts
@@ -31,7 +31,6 @@ import {
 } from "./colorUtils"; // Adjust the path if necessary
 
 import { describe, it, expect, beforeAll, vi } from "vitest";
-import { ZodError } from "zod";
 
 // Mock the Image and Canvas for getAverageColor
 beforeAll(() => {
@@ -98,20 +97,20 @@ describe("Color Manipulation Functions", () => {
       expect(cssColorStringToHex("#123456")).toBe("#123456");
     });
 
-    it("should be case-sensitive for named colors", () => {
-      expect(() => cssColorStringToHex("Green")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("PURPLE")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("Blue")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("SKY")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("Red")).toThrow(ZodError);
+    it("should not throw for differently cased named colors", () => {
+      expect(() => cssColorStringToHex("Green")).not.toThrow();
+      expect(() => cssColorStringToHex("PURPLE")).not.toThrow();
+      expect(() => cssColorStringToHex("Blue")).not.toThrow();
+      expect(() => cssColorStringToHex("SKY")).not.toThrow();
+      expect(() => cssColorStringToHex("Red")).not.toThrow();
     });
 
-    it("should throw ZodError for invalid color strings", () => {
-      expect(() => cssColorStringToHex("unknownColor")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("#12")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("123456")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("#abcd")).toThrow(ZodError);
-      expect(() => cssColorStringToHex("")).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid color strings", () => {
+      expect(() => cssColorStringToHex("unknownColor")).not.toThrow();
+      expect(() => cssColorStringToHex("#12")).not.toThrow();
+      expect(() => cssColorStringToHex("123456")).not.toThrow();
+      expect(() => cssColorStringToHex("#abcd")).not.toThrow();
+      expect(() => cssColorStringToHex("")).not.toThrow();
     });
   });
 
@@ -128,12 +127,10 @@ describe("Color Manipulation Functions", () => {
       expect(lightenColor("#654321", -10)).toBe("#5B3917");
     });
 
-    it("should throw ZodError for invalid lightness values", () => {
-      expect(() => lightenColor("#123456", "10" as unknown as number)).toThrow(
-        ZodError
-      );
-      expect(() => lightenColor("#123456", 300)).toThrow(ZodError);
-      expect(() => lightenColor("#123456", -300)).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid lightness values", () => {
+      expect(() => lightenColor("#123456", "10" as unknown as number)).not.toThrow();
+      expect(() => lightenColor("#123456", 300)).not.toThrow();
+      expect(() => lightenColor("#123456", -300)).not.toThrow();
     });
 
     it("should handle short hex codes by expanding them", () => {
@@ -141,14 +138,12 @@ describe("Color Manipulation Functions", () => {
       expect(lightenColor("#fff", -10)).toBe("#F5F5F5");
     });
 
-    it("should throw ZodError for invalid inputs", () => {
-      expect(() => lightenColor("notAColor", 10)).toThrow(ZodError);
-      expect(() => lightenColor("#12345", 10)).toThrow(ZodError);
-      expect(() => lightenColor("#123456", "10" as unknown as number)).toThrow(
-        ZodError
-      );
-      expect(() => lightenColor("#123456", 300)).toThrow(ZodError);
-      expect(() => lightenColor("#123456", -300)).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid inputs", () => {
+      expect(() => lightenColor("notAColor", 10)).not.toThrow();
+      expect(() => lightenColor("#12345", 10)).not.toThrow();
+      expect(() => lightenColor("#123456", "10" as unknown as number)).not.toThrow();
+      expect(() => lightenColor("#123456", 300)).not.toThrow();
+      expect(() => lightenColor("#123456", -300)).not.toThrow();
     });
   });
 
@@ -160,12 +155,12 @@ describe("Color Manipulation Functions", () => {
       expect(hexToRgb("#ABCDEF")).toEqual({ r: 171, g: 205, b: 239 });
     });
 
-    it("should throw ZodError for invalid hex formats", () => {
-      expect(() => hexToRgb("#FFF")).toThrow(ZodError);
-      expect(() => hexToRgb("123456")).toThrow(ZodError);
-      expect(() => hexToRgb("#12345G")).toThrow(ZodError);
-      expect(() => hexToRgb("#1234")).toThrow(ZodError);
-      expect(() => hexToRgb("")).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid hex formats", () => {
+      expect(() => hexToRgb("#FFF")).not.toThrow();
+      expect(() => hexToRgb("123456")).not.toThrow();
+      expect(() => hexToRgb("#12345G")).not.toThrow();
+      expect(() => hexToRgb("#1234")).not.toThrow();
+      expect(() => hexToRgb("")).not.toThrow();
     });
   });
 
@@ -182,14 +177,12 @@ describe("Color Manipulation Functions", () => {
       expect(rgbToHex(16, 32, 48)).toBe("#102030");
     });
 
-    it("should throw ZodError for invalid RGB values", () => {
-      expect(() => rgbToHex(-1, 0, 0)).toThrow(ZodError);
-      expect(() => rgbToHex(0, 256, 0)).toThrow(ZodError);
-      expect(() => rgbToHex(0, 0, "255" as unknown as number)).toThrow(
-        ZodError
-      );
-      expect(() => rgbToHex(0.5, 0, 0)).toThrow(ZodError);
-      expect(() => rgbToHex(NaN, 0, 0)).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid RGB values", () => {
+      expect(() => rgbToHex(-1, 0, 0)).not.toThrow();
+      expect(() => rgbToHex(0, 256, 0)).not.toThrow();
+      expect(() => rgbToHex(0, 0, "255" as unknown as number)).not.toThrow();
+      expect(() => rgbToHex(0.5, 0, 0)).not.toThrow();
+      expect(() => rgbToHex(NaN, 0, 0)).not.toThrow();
     });
   });
 
@@ -209,14 +202,12 @@ describe("Color Manipulation Functions", () => {
       expect(rgbToHsl(192, 192, 192)).toEqual([0, 0, 75]);
     });
 
-    it("should throw ZodError for invalid RGB inputs", () => {
-      expect(() => rgbToHsl(-10, 0, 0)).toThrow(ZodError);
-      expect(() => rgbToHsl(0, 300, 0)).toThrow(ZodError);
-      expect(() => rgbToHsl(0, 0, "255" as unknown as number)).toThrow(
-        ZodError
-      );
-      expect(() => rgbToHsl(0.5, 0, 0)).toThrow(ZodError);
-      expect(() => rgbToHsl(NaN, 0, 0)).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid RGB inputs", () => {
+      expect(() => rgbToHsl(-10, 0, 0)).not.toThrow();
+      expect(() => rgbToHsl(0, 300, 0)).not.toThrow();
+      expect(() => rgbToHsl(0, 0, "255" as unknown as number)).not.toThrow();
+      expect(() => rgbToHsl(0.5, 0, 0)).not.toThrow();
+      expect(() => rgbToHsl(NaN, 0, 0)).not.toThrow();
     });
   });
 
@@ -233,16 +224,14 @@ describe("Color Manipulation Functions", () => {
       expect(hslToHex(0, 0, 50)).toBe("#808080"); // Gray
     });
 
-    it("should throw ZodError for invalid HSL inputs", () => {
-      expect(() => hslToHex(-10, 50, 50)).toThrow(ZodError);
-      expect(() => hslToHex(361, 50, 50)).toThrow(ZodError);
-      expect(() => hslToHex(120, -1, 50)).toThrow(ZodError);
-      expect(() => hslToHex(120, 101, 50)).toThrow(ZodError);
-      expect(() => hslToHex(120, 50, -1)).toThrow(ZodError);
-      expect(() => hslToHex(120, 50, 101)).toThrow(ZodError);
-      expect(() => hslToHex("120" as unknown as number, 50, 50)).toThrow(
-        ZodError
-      );
+    it("should fall back instead of throwing for invalid HSL inputs", () => {
+      expect(() => hslToHex(-10, 50, 50)).not.toThrow();
+      expect(() => hslToHex(361, 50, 50)).not.toThrow();
+      expect(() => hslToHex(120, -1, 50)).not.toThrow();
+      expect(() => hslToHex(120, 101, 50)).not.toThrow();
+      expect(() => hslToHex(120, 50, -1)).not.toThrow();
+      expect(() => hslToHex(120, 50, 101)).not.toThrow();
+      expect(() => hslToHex("120" as unknown as number, 50, 50)).not.toThrow();
     });
   });
 
@@ -255,11 +244,11 @@ describe("Color Manipulation Functions", () => {
       expect(getContrast("#808080")).toBe("text-gray-800"); // Medium gray
     });
 
-    it("should throw ZodError for invalid hex color formats", () => {
-      expect(() => getContrast("FFFFFF")).toThrow(ZodError);
-      expect(() => getContrast("#FFF")).toThrow(ZodError);
-      expect(() => getContrast("#12345G")).toThrow(ZodError);
-      expect(() => getContrast("")).toThrow(ZodError);
+    it("should fall back instead of throwing for invalid hex color formats", () => {
+      expect(() => getContrast("FFFFFF")).not.toThrow();
+      expect(() => getContrast("#FFF")).not.toThrow();
+      expect(() => getContrast("#12345G")).not.toThrow();
+      expect(() => getContrast("")).not.toThrow();
     });
 
     it("should handle edge YIQ values", () => {
@@ -291,14 +280,12 @@ describe("Color Manipulation Functions", () => {
       ).rejects.toThrow("Failed to load image.");
     });
 
-    it("should throw ZodError for invalid imgSrc inputs", async () => {
-      await expect(getAverageColor("not-a-valid-url")).rejects.toThrow(
-        ZodError
-      );
+    it("should fall back instead of throwing for invalid imgSrc inputs", async () => {
+      await expect(getAverageColor("not-a-valid-url")).resolves.toBeDefined();
       await expect(
         getAverageColor("ftp://invalid-protocol.com")
       ).rejects.toThrow(Error);
-      await expect(getAverageColor("")).rejects.toThrow(ZodError);
+      await expect(getAverageColor("")).resolves.toBeDefined();
     });
   });
 });
````

- [ ] **Step 4: Add the Tauri stand-in and the first browser test**

This test protects the saved file: opening the app must not change boards or pins.

Create `test/e2e/fixtures.ts`:

````ts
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
        { id: "todo", title: "Backlog", cards: [card("c1", "Write pricing page copy"), card("c2", "Explore offline sync")] },
        { id: "doing", title: "In Progress", cards: [card("c3", "Fix import crash", { color: "bg-red-600" })] },
      ],
    },
    { id: "reading", title: "Reading List", createdAt: "2026-11-02T09:00:00.000Z", lastEdited: "2026-12-12T09:00:00.000Z", columns: [] },
    { id: "home", title: "Home Renovation", createdAt: "2026-11-03T09:00:00.000Z", lastEdited: "2026-12-01T09:00:00.000Z", columns: [] },
  ],
  pins: [{ id: "launch", title: "Product Launch" }],
});

/** Stands in for the Tauri backend. Saved data lives in localStorage, so it survives reloads. */
const installTauriStub = (initial: SavedData) => {
  const key = "tauri-stub";
  const data: Record<string, unknown> = JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  const persist = () => localStorage.setItem(key, JSON.stringify(data));
  persist();
  let callbackId = 0;

  const storeCommands: Record<string, (args: { key: string; value?: unknown }) => unknown> = {
    load: () => 1,
    get_store: () => 1,
    get: ({ key }) => [data[key] ?? null, key in data],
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
    __TAURI_OS_PLUGIN_INTERNALS__: {
      platform: "macos", os_type: "macos", family: "unix", arch: "aarch64", version: "15", eol: "\n", exe_extension: "",
    },
    __TAURI_EVENT_PLUGIN_INTERNALS__: { unregisterListener: () => {} },
    __TAURI_INTERNALS__: {
      metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
      transformCallback: () => ++callbackId,
      unregisterCallback: () => {},
      convertFileSrc: (path: string) => path,
      invoke: async (command: string, args: { key: string; value?: unknown }) => {
        const [plugin, name] = command.split("|") as [string, string];
        if (plugin === "plugin:store") return storeCommands[name]?.(args) ?? null;
        if (command === "plugin:autostart|is_enabled") return false;
        if (plugin === "plugin:event") return 1;
        return null;
      },
    },
  });
};

export const savedData = (page: Page): Promise<SavedData> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tauri-stub") ?? "{}"));

export const test = base.extend<{ saved: SavedData; pageErrors: string[] }>({
  // eslint-disable-next-line no-empty-pattern
  saved: [async ({}, use) => use(sampleData()), { option: true }],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page, saved }, use) => {
    await page.addInitScript(installTauriStub, saved);
    await use(page);
  },
});

export { expect };
````

Create `test/e2e/global-setup.ts`:

````ts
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

import { chromium } from "@playwright/test";

/** Visits each page once. Vite reloads pages the first time it sees their packages. */
export default async function globalSetup() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const path of ["/", "/kanban/warmup", "/settings", "/import", "/"]) {
    await page.goto(`http://127.0.0.1:3477${path}`);
    await page.waitForTimeout(2500);
  }
  await browser.close();
}
````

Create `test/e2e/data.spec.ts`:

````ts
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

import { expect, sampleData, savedData, test } from "./fixtures";

test("loading does not change saved boards or pins", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#board-preview").first()).toBeVisible();
  await page.waitForTimeout(400); // autosave waits 100ms
  const { boards, pins } = await savedData(page);
  expect({ boards, pins }).toEqual(sampleData());
});
````

- [ ] **Step 5: Run everything**

Run: `pnpm test && pnpm exec playwright test --project=chromium`
Expected: 26 unit tests and 1 browser test pass.

- [ ] **Step 6: Commit**

```bash
git add .gitignore package.json pages/index.spec.ts playwright.config.ts test/e2e/data.spec.ts test/e2e/fixtures.ts test/e2e/global-setup.ts test/setup.ts utils/colorUtils.spec.ts vitest.config.ts pnpm-lock.yaml
git commit -m "test: make unit tests run and add browser tests"
```

---

### Task 2: Theme tokens, font and motion

**Files:**
- Create: `test/e2e/theme.spec.ts`
- Create: `utils/contrast.ts`
- Create: `utils/themeTokens.spec.ts`
- Create: `utils/themeTokens.ts`
- Modify: `assets/css/global.css`
- Modify: `components/kanban/Card.vue`
- Modify: `layouts/default.vue`
- Modify: `nuxt.config.ts`
- Modify: `package.json`
- Modify: `utils/themes.ts`

**Interfaces:**
- Consumes: the fixtures from Task 1.
- Produces: `resolveTokens(themeName, savedColors, systemPrefersDark): ThemeTokens`, `tokensToCssVars(tokens)`, `contrastRatio`, `mixHex(color, base, amount)`, `isLightColor`, `ensureReadable(color, target, backgrounds, minimum = 4.5)`. CSS classes `primary-button`, `quiet-button`, `icon-button`, `field`, `checkbox`, `text-danger`. CSS variables `--motion-fast` and `--motion-medium`.

This fixes near-white card text in the light theme after a restart. Cards now use the theme's text colour instead of working one out from colours that had not loaded yet. The `fixed` and `ml-16` classes around the old sidebar are temporary; Task 5 removes them.

- [ ] **Step 1: Write the failing tests**

Create `utils/themeTokens.spec.ts`:

````ts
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

import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { resolveTokens, tokensToCssVars } from "./themeTokens";
import { dark, light } from "./themes";

const oldDark = { ...dark, bgPrimary: "#111112", accent: "#2150c0" };

describe("resolveTokens", () => {
  it.each(["light", "dark", "catppuccin"])("keeps all %s text readable", (name) => {
    const t = resolveTokens(name, null, true);
    for (const text of [t.text, t.textMid, t.textDim, t.accentInk, t.danger]) {
      for (const surface of [t.background, t.sidebar, t.column, t.card]) {
        expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrastRatio(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.accentInk, t.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("ignores a saved palette for built-in themes", () => {
    expect(resolveTokens("dark", oldDark, true).background).toBe("#131318");
  });

  it("follows the system for the auto theme", () => {
    expect(resolveTokens("auto", null, false).background).toBe("#f7f7f9");
    expect(resolveTokens("auto", null, true).background).toBe("#131318");
  });

  it("uses saved colours for a custom theme and repairs weak text", () => {
    const custom = { ...light, bgPrimary: "#ffffff", elevation2: "#eeeeee", textD3: "#dddddd" };
    const t = resolveTokens("custom", custom, true);
    expect(t.background).toBe("#ffffff");
    expect(t.card).toBe("#eeeeee");
    expect(contrastRatio(t.textDim, t.card)).toBeGreaterThanOrEqual(4.5);
  });

  it("falls back to dark for an unknown theme or missing custom colours", () => {
    expect(resolveTokens("nope", null, false).background).toBe("#131318");
    expect(resolveTokens("custom", null, false).background).toBe("#131318");
  });
});

describe("tokensToCssVars", () => {
  it("also fills the variables that older classes use", () => {
    const vars = tokensToCssVars(resolveTokens("light", null, false));
    expect(vars["--surface-card"]).toBe("#ffffff");
    expect(vars["--elevation-2"]).toBe("#ffffff");
    expect(vars["--text-dim-3"]).toBe("#60606f");
  });
});
````

Create `test/e2e/theme.spec.ts`:

````ts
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

import { expect, sampleData, test } from "./fixtures";

const oldLightPalette = {
  accent: "#1d4ed8", accentDarker: "#1e40af", bgPrimary: "#ffffff",
  elevation1: "#ededed", elevation2: "#dadbdc", elevation3: "#c7c7c7",
  text: "#1e293b", textButtons: "#f1f5f9",
  textD1: "#334155", textD2: "#475569", textD3: "#64748b", textD4: "#94a3b8",
};

test.describe("with a palette saved by version 0.8.2", () => {
  test.use({
    saved: { ...sampleData(), activeTheme: "light", colors: oldLightPalette },
  });

  test("the new light theme is used, and cards are readable after a reload", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(page.locator(".kanban-card").first()).toBeVisible();
    await page.reload();
    await expect(page.locator(".default-layout")).toHaveCSS("background-color", "rgb(247, 247, 249)");
    await expect(page.locator(".kanban-card").first()).toHaveCSS("color", "rgb(27, 27, 35)");
  });
});

test.describe("with a theme name but no saved palette", () => {
  test.use({ saved: { ...sampleData(), activeTheme: "light" } });

  test("card text matches the theme", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(page.locator(".kanban-card").first()).toHaveCSS("color", "rgb(27, 27, 35)");
  });
});
````

- [ ] **Step 2: Check that they fail**

Run: `pnpm test; pnpm exec playwright test --project=chromium`
Expected: `Failed to resolve import "./contrast"`, and both tests in `theme.spec.ts` fail.

- [ ] **Step 3: Add the colour code and new palettes**

Create `utils/contrast.ts`:

````ts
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

const channels = (hex: string): [number, number, number] => {
  const short = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(hex);
  const full = short ? short.slice(1).map((c) => c + c).join("") : hex.replace("#", "");
  const value = Number.parseInt(full.slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two hex colours, from 1 to 21. */
export const contrastRatio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Mixes `amount` (0 to 1) of `color` into `base`. */
export const mixHex = (color: string, base: string, amount: number): string => {
  const from = channels(color);
  const to = channels(base);
  return (
    "#" +
    from
      .map((c, i) => Math.round(c * amount + to[i]! * (1 - amount)))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
};

export const isLightColor = (hex: string): boolean =>
  contrastRatio(hex, "#000000") > contrastRatio(hex, "#ffffff");

/**
 * Moves `color` towards `target` until it is readable on every background.
 * Returns `target` when nothing in between is readable.
 */
export const ensureReadable = (
  color: string,
  target: string,
  backgrounds: string[],
  minimum = 4.5
): string => {
  for (let step = 0; step < 10; step++) {
    const candidate = mixHex(target, color, step / 10);
    if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= minimum)) {
      return candidate;
    }
  }
  return target;
};
````

Create `utils/themeTokens.ts`:

````ts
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

import type { Theme } from "@/types/kanban-types";
import { ensureReadable, isLightColor, mixHex } from "./contrast";

export interface ThemeTokens {
  background: string;
  sidebar: string;
  column: string;
  card: string;
  border: string;
  hover: string;
  text: string;
  textMid: string;
  textDim: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentInk: string;
  onAccent: string;
  danger: string;
}

const light: ThemeTokens = {
  background: "#f7f7f9",
  sidebar: "#f0f0f4",
  column: "#ebebf0",
  card: "#ffffff",
  border: "#dcdce4",
  hover: "#e4e4eb",
  text: "#1b1b23",
  textMid: "#474755",
  textDim: "#60606f",
  accent: "#4f46e5",
  accentHover: "#4338ca",
  accentSoft: "#e3e2fb",
  accentInk: "#4036c4",
  onAccent: "#ffffff",
  danger: "#a81f1b",
};

const dark: ThemeTokens = {
  background: "#131318",
  sidebar: "#18181f",
  column: "#1d1d25",
  card: "#292933",
  border: "#363643",
  hover: "#2a2a35",
  text: "#f1f1f6",
  textMid: "#c5c5d1",
  textDim: "#a0a0b0",
  accent: "#6158ec",
  accentHover: "#5048d8",
  accentSoft: "#2d2b58",
  accentInk: "#bbb6ff",
  onAccent: "#ffffff",
  danger: "#ffaaa3",
};

const catppuccin: ThemeTokens = {
  background: "#1e1e2e",
  sidebar: "#181825",
  column: "#252537",
  card: "#313244",
  border: "#45475a",
  hover: "#363850",
  text: "#f4f4f5",
  textMid: "#d4d4d8",
  textDim: "#acacbc",
  accent: "#f28fad",
  accentHover: "#e07d9b",
  accentSoft: "#452f42",
  accentInk: "#f7b3c7",
  onAccent: "#1a1826",
  danger: "#ffaaa3",
};

const fromCustomTheme = (theme: Theme): ThemeTokens => {
  const surfaces = [theme.bgPrimary, theme.elevation1, theme.elevation2];
  const accentSoft = mixHex(theme.accent, theme.bgPrimary, 0.18);

  return {
    background: theme.bgPrimary,
    sidebar: mixHex(theme.elevation1, theme.bgPrimary, 0.5),
    column: theme.elevation1,
    card: theme.elevation2,
    border: theme.elevation3,
    hover: theme.elevation2,
    text: theme.text,
    textMid: ensureReadable(theme.textD2, theme.text, surfaces),
    textDim: ensureReadable(theme.textD3, theme.text, surfaces),
    accent: theme.accent,
    accentHover: theme.accentDarker,
    accentSoft,
    accentInk: ensureReadable(theme.accent, theme.text, [...surfaces, accentSoft]),
    onAccent: theme.textButtons,
    danger: isLightColor(theme.bgPrimary) ? light.danger : dark.danger,
  };
};

/**
 * Built-in themes always come from code. The palette saved on disk may be from
 * an older version, so it is only used for custom themes.
 */
export const resolveTokens = (
  themeName: string,
  savedColors: Theme | null,
  systemPrefersDark: boolean
): ThemeTokens => {
  if (themeName === "auto") return systemPrefersDark ? dark : light;
  if (themeName === "light") return light;
  if (themeName === "catppuccin") return catppuccin;
  if (themeName === "custom" && savedColors) return fromCustomTheme(savedColors);
  return dark;
};

export const tokensToCssVars = (t: ThemeTokens): Record<string, string> => ({
  "--bg-primary": t.background,
  "--surface-sidebar": t.sidebar,
  "--surface-column": t.column,
  "--surface-card": t.card,
  "--surface-hover": t.hover,
  "--border": t.border,
  "--text": t.text,
  "--text-mid": t.textMid,
  "--text-dim": t.textDim,
  "--accent": t.accent,
  "--accent-soft": t.accentSoft,
  "--accent-ink": t.accentInk,
  "--on-accent": t.onAccent,
  "--danger": t.danger,

  // Names used by classes that later phases replace
  "--accent-darker": t.accentHover,
  "--logo-accent": t.accent,
  "--elevation-1": t.column,
  "--elevation-2": t.card,
  "--elevation-3": t.border,
  "--text-buttons": t.onAccent,
  "--text-dim-1": t.textMid,
  "--text-dim-2": t.textMid,
  "--text-dim-3": t.textDim,
  "--text-dim-4": t.textDim,
});
````

Patch `utils/themes.ts`:

````diff
--- a/utils/themes.ts
+++ b/utils/themes.ts
@@ -22,48 +22,48 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import type { Theme } from "@/types/kanban-types";
 
 export const light: Theme = {
-  accent: "#1d4ed8",
-  accentDarker: "#1e40af",
-  bgPrimary: "#ffffff",
-  elevation1: "#ededed",
-  elevation2: "#dadbdc",
-  elevation3: "#c7c7c7",
-  text: "#1e293b",
-  textButtons: "#f1f5f9",
-  textD1: "#334155",
-  textD2: "#475569",
-  textD3: "#64748b",
-  textD4: "#94a3b8",
+  accent: "#4f46e5",
+  accentDarker: "#4338ca",
+  bgPrimary: "#f7f7f9",
+  elevation1: "#ebebf0",
+  elevation2: "#ffffff",
+  elevation3: "#dcdce4",
+  text: "#1b1b23",
+  textButtons: "#ffffff",
+  textD1: "#474755",
+  textD2: "#474755",
+  textD3: "#60606f",
+  textD4: "#60606f",
 } as const;
 
 export const dark: Theme = {
-  accent: "#2150c0",
-  accentDarker: "#17367d",
-  bgPrimary: "#111112",
-  elevation1: "#1b1b1d",
-  elevation2: "#27272a",
-  elevation3: "#333338",
-  text: "#f4f4f5",
-  textButtons: "#f1f5f9",
-  textD1: "#e4e4e7",
-  textD2: "#d4d4d8",
-  textD3: "#a1a1aa",
-  textD4: "#71717a",
+  accent: "#6158ec",
+  accentDarker: "#5048d8",
+  bgPrimary: "#131318",
+  elevation1: "#1d1d25",
+  elevation2: "#292933",
+  elevation3: "#363643",
+  text: "#f1f1f6",
+  textButtons: "#ffffff",
+  textD1: "#c5c5d1",
+  textD2: "#c5c5d1",
+  textD3: "#a0a0b0",
+  textD4: "#a0a0b0",
 } as const;
 
 export const catppuccin: Theme = {
   accent: "#f28fad",
-  accentDarker: "#c97790",
+  accentDarker: "#e07d9b",
   bgPrimary: "#1e1e2e",
-  elevation1: "#302d41",
-  elevation2: "#575268",
-  elevation3: "#6e6c7e",
+  elevation1: "#252537",
+  elevation2: "#313244",
+  elevation3: "#45475a",
   text: "#f4f4f5",
   textButtons: "#1a1826",
-  textD1: "#e4e4e7",
+  textD1: "#d4d4d8",
   textD2: "#d4d4d8",
-  textD3: "#a1a1aa",
-  textD4: "#71717a",
+  textD3: "#acacbc",
+  textD4: "#acacbc",
 } as const;
 
 export default {
````

- [ ] **Step 4: Add the font and motion settings**

Patch `package.json`:

````diff
--- a/package.json
+++ b/package.json
@@ -45,6 +45,7 @@
   },
   "dependencies": {
     "@eslint/eslintrc": "3.3.5",
+    "@fontsource-variable/inter": "^5.3.2",
     "@heroicons/vue": "2.2.0",
     "@paralleldrive/cuid2": "3.3.0",
     "@phosphor-icons/vue": "^2.1.6",
````

Patch `nuxt.config.ts`:

````diff
--- a/nuxt.config.ts
+++ b/nuxt.config.ts
@@ -8,7 +8,7 @@ import license from "rollup-plugin-license";
 // https://v3.nuxtjs.org/api/configuration/nuxt.config
 export default defineNuxtConfig({
   app: { pageTransition: { mode: "out-in", name: "page" } },
-  css: ["@/assets/css/scrollbars.css", "@/assets/css/global.css"],
+  css: ["@fontsource-variable/inter", "@/assets/css/scrollbars.css", "@/assets/css/global.css"],
   devtools: {
     enabled: false,
   },
````

Replace all of `assets/css/global.css`:

````css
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

:root {
  --motion-fast: 120ms;
  --motion-medium: 180ms;
}

body {
  font-family: "Inter Variable", system-ui, sans-serif;
  font-size: 14px;
  overscroll-behavior: none;
  scroll-behavior: smooth;
  background-color: #131318;
}

.smooth-dnd-container {
  min-height: 40px !important;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.disable-animations *,
body:has(> .disable-animations) * {
  animation: none !important;
  transition: none !important;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
  }
}
````

Run: `pnpm install`

- [ ] **Step 5: Apply the theme in the layout and cards**

Replace all of `layouts/default.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev> -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <div
    :style="cssVars"
    :class="{ 'disable-animations': !settings.animationsEnabled }"
    class="default-layout flex h-screen overflow-hidden"
  >
    <template v-if="ready">
      <Sidebar class="fixed left-0 w-8" />
      <div class="custom-scrollbar ml-16 min-w-0 flex-1 overflow-auto">
        <slot />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { resolveTokens, tokensToCssVars } from "@/utils/themeTokens";

const { setLocale, setLocaleCookie } = useI18n();

const settings = useSettingsStore();
const theme = useThemeStore();
const layout = useLayoutStore();
const boards = useBoardsStore();

const systemPrefersDark = usePreferredDark();

// Pages wait for this, so they never render with default settings or colours
const ready = ref(false);

onMounted(async () => {
  try {
    await settings.loadSettings();
    await theme.loadThemeSettings();
    await layout.loadLayoutSettings();
    await boards.init();

    await setLocale(settings.locale as Parameters<typeof setLocale>[0]);
    setLocaleCookie(settings.locale as Parameters<typeof setLocale>[0]);
  } catch (error) {
    console.error("Failed to load saved data:", error);
  } finally {
    ready.value = true;
  }
});

watch(systemPrefersDark, (isDark) => {
  if (theme.autoThemeEnabled) theme.toggleAutoTheme(isDark ? "dark" : "light");
});

const cssVars = computed(() =>
  tokensToCssVars(resolveTokens(theme.activeTheme, theme.colors, systemPrefersDark.value))
);
</script>

<style>
.default-layout {
  background-color: var(--bg-primary);
  color: var(--text);
  overscroll-behavior: none;
}

.bg-primary {
  background-color: var(--bg-primary);
}

.bg-primary-darker {
  background-color: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.fill-bg-primary-darker {
  fill: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.bg-elevation-1 {
  background-color: var(--elevation-1);
}

.bg-elevation-2 {
  background-color: var(--elevation-2);
}

.bg-elevation-2-hover:hover {
  background-color: var(--surface-hover);
}

.bg-elevation-3 {
  background-color: var(--elevation-3);
}

.bg-elevation-3-hover:hover {
  background-color: var(--elevation-3);
}

.bg-elevation-4 {
  background-color: color-mix(in srgb, var(--elevation-3) 95%, white);
}

.bg-button-text {
  background-color: var(--text-buttons);
}

.bg-accent {
  background-color: var(--accent);
}

.bg-accent:hover {
  background-color: var(--accent-darker);
}

.bg-accent-no-hover {
  background-color: var(--accent);
}

.border-b-bg-primary {
  border-bottom-color: var(--bg-primary);
}

.border-elevation-1 {
  border-color: var(--elevation-1);
}

.border-elevation-2 {
  border-color: var(--elevation-2);
}

.border-elevation-3 {
  border-color: var(--elevation-3);
}

.border-elevation-5 {
  border-color: color-mix(in srgb, var(--elevation-3) 85%, white);
}

.border-accent {
  border-color: var(--accent);
}

.border-accent-focus:focus {
  border-color: var(--accent);
}

.text-accent-lighter {
  color: color-mix(in srgb, var(--accent) 70%, white);
}

.text-accent-logo-icon {
  color: var(--logo-accent);
}

.text-accent {
  color: var(--accent);
}

.text-accent-hover:hover {
  color: var(--accent);
}

.text-accent-darker-hover:hover {
  color: var(--accent-darker);
}

.text-normal {
  color: var(--text);
}

.text-dim-1 {
  color: var(--text-dim-1);
}

.text-dim-2 {
  color: var(--text-dim-2);
}

.text-dim-3 {
  color: var(--text-dim-3);
}

.text-dim-3-placeholder::placeholder {
  color: var(--text-dim-3);
}

.text-dim-4 {
  color: var(--text-dim-4);
}

.text-buttons {
  color: var(--text-buttons);
}

.text-no-overflow {
  overflow-wrap: break-word;
  white-space: normal;
  overflow: hidden;
}

.text-no-overflow-task {
  overflow-wrap: anywhere;
  white-space: normal;
  overflow: hidden;
}

.text-danger {
  color: var(--danger);
}

.transition-button {
  transition: background-color var(--motion-fast), color var(--motion-fast);
}

.primary-button {
  border-radius: 9px;
  background-color: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
  transition: background-color var(--motion-fast);
}

.primary-button:hover {
  background-color: var(--accent-darker);
}

.quiet-button,
.icon-button {
  border-radius: 8px;
  color: var(--text-mid);
  transition: background-color var(--motion-fast);
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quiet-button:hover,
.icon-button:hover {
  background-color: var(--surface-hover);
}

.field {
  border: 1px solid var(--border);
  border-radius: 9px;
  background-color: var(--surface-card);
  color: var(--text);
}

.field::placeholder {
  color: var(--text-dim);
}

.checkbox {
  width: 17px;
  height: 17px;
  accent-color: var(--accent);
}

.page-enter-active,
.page-leave-active {
  transition: opacity var(--motion-fast) ease;
}

.page-enter-from,
.page-leave-to {
  opacity: 0;
}
</style>
````

Patch `components/kanban/Card.vue`:

````diff
--- a/components/kanban/Card.vue
+++ b/components/kanban/Card.vue
@@ -208,10 +208,7 @@ const emit = defineEmits<{
 const { locale } = useI18n();
 
 const globalSettingsStore = useSettingsStore();
-const themeStore = useThemeStore();
 
-// eslint-disable-next-line @typescript-eslint/no-explicit-any
-const savedColors: Ref<any> = ref(null); // TODO: add types for saved theme in board
 const cardRef: Ref<HTMLDivElement | null> = ref(null);
 
 const name = ref(props.card.name);
@@ -240,10 +237,6 @@ watch(
   { deep: true }
 );
 
-onMounted(() => {
-  savedColors.value = themeStore.colors;
-});
-
 const cardHasNoExtraProperties = computed(() => {
   return (
     (!tasks.value || tasks.value.length === 0) &&
@@ -335,11 +328,7 @@ const cardBackgroundColor = computed(() => {
 });
 
 const cardTextColor = computed(() => {
-  if (cardBackgroundColor.value === "bg-elevation-2") {
-    if (savedColors.value) {
-      return getContrast(savedColors.value.elevation2);
-    }
-  }
+  if (cardBackgroundColor.value === "bg-elevation-2") return "text-normal";
 
   if (cardBackgroundColor.value.startsWith("#")) {
     return getContrast(cardBackgroundColor.value);
@@ -349,14 +338,7 @@ const cardTextColor = computed(() => {
 });
 
 const cardTextColorDim = computed(() => {
-  if (cardBackgroundColor.value === "bg-elevation-2") {
-    if (savedColors.value) {
-      if (getContrast(savedColors.value.elevation2) === "text-gray-50") {
-        return "text-gray-300";
-      }
-      return "text-gray-700";
-    }
-  }
+  if (cardBackgroundColor.value === "bg-elevation-2") return "text-dim-3";
 
   if (cardBackgroundColor.value.startsWith("#")) {
     if (getContrast(cardBackgroundColor.value) === "text-gray-50") {
````

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm exec playwright test --project=chromium`
Expected: 34 unit tests and 3 browser tests pass.

- [ ] **Step 7: Commit**

```bash
git add assets/css/global.css components/kanban/Card.vue layouts/default.vue nuxt.config.ts package.json test/e2e/theme.spec.ts utils/contrast.ts utils/themeTokens.spec.ts utils/themeTokens.ts utils/themes.ts pnpm-lock.yaml
git commit -m "feat(theme): add readable theme tokens and the Inter typeface"
```

---

### Task 3: Dialogs

**Files:**
- Create: `composables/useModalStack.ts`
- Create: `test/e2e/dialogs.spec.ts`
- Modify: `components/Modal.vue`
- Modify: `components/Sidebar.vue`
- Modify: `components/modal/CardTags.vue`
- Modify: `components/modal/Changelog.vue`
- Modify: `components/modal/Confirmation.vue`
- Modify: `components/modal/CustomBackground.vue`
- Modify: `components/modal/EditCard.vue`
- Modify: `components/modal/Help.vue`
- Modify: `components/modal/NewBoard.vue`
- Modify: `components/modal/RenameBoard.vue`
- Modify: `pages/index.vue`
- Modify: `pages/kanban/[id].vue`
- Modify: `pages/settings.vue`

**Interfaces:**
- Consumes: `--motion-medium` from Task 2.
- Produces: `<Modal :open :label>`, where `open` mounts and unmounts the dialog. Put `data-autofocus` on the element that should get focus. Dialog wrappers have one root element, so `:open` on a wrapper reaches `Modal`.

Closed dialogs used to stay on the page, hidden. They now leave it, focus stays inside an open one, and Escape closes only the top one.

- [ ] **Step 1: Write the failing tests**

Create `test/e2e/dialogs.spec.ts`:

````ts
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

import { expect, savedData, test } from "./fixtures";

test("dialogs keep focus inside, close on Escape and give focus back", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: /^Help/ });
  // WebKit does not focus a button when it is clicked, so open it from the keyboard
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("the card editor opens, edits and closes", async ({ page }) => {
  await page.goto("/kanban/launch");
  await page.getByText("Write pricing page copy").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText("Add Task").click();
  await dialog.getByPlaceholder("Enter").first().fill("Check totals");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Check totals")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("the date picker works inside the card editor", async ({ page, pageErrors }) => {
  await page.goto("/kanban/launch");
  await page.getByText("Write pricing page copy").click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("button", { hasText: /date/i }).first().click();
  await page.locator(".vc-day-content", { hasText: /^15$/ }).first().click();
  // Choosing a day closes the picker, so reopen it to set the hour
  await expect(page.locator(".vc-day-content")).toHaveCount(0);
  await dialog.getByRole("button", { name: /^Due/ }).click();
  await page.locator(".vc-time-select-group select").first().selectOption("9");
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: { dueDate?: string }[] }[] }[];
      const due = boards[0]!.columns[0]!.cards[0]!.dueDate;
      return due ? [new Date(due).getDate(), new Date(due).getHours()] : null;
    })
    .toEqual([15, 9]);

  // v-calendar throws these in version 0.8.2 too. Anything else is a new problem.
  const known = /dayIndex|Maximum call stack/;
  pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((message) => !known.test(message)));
});

test("deleting a board asks first and Enter confirms", async ({ page }) => {
  await page.goto("/kanban/reading");
  await page.locator("#kanban-cols-container").waitFor();
  await page.locator(".absolute.top-4 button").last().click();
  await page.getByRole("menuitem", { name: "Delete Board" }).click();
  await expect(page.getByRole("dialog")).toContainText("Reading List");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => ((await savedData(page)).boards as unknown[]).length).toBe(2);
});
````

- [ ] **Step 2: Check that they fail**

Run: `pnpm exec playwright test --project=chromium`
Expected: all 4 tests in `dialogs.spec.ts` fail; the other 3 pass.

- [ ] **Step 3: Rewrite the shared dialog**

Create `composables/useModalStack.ts`:

````ts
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

const openModals = ref<symbol[]>([]);

/** Tracks which dialogs are open so only the topmost one reacts to the keyboard. */
export function useModalStack() {
  const id = Symbol("modal");

  const remove = () => {
    openModals.value = openModals.value.filter((other) => other !== id);
  };
  const add = () => {
    remove();
    openModals.value.push(id);
  };
  const isTopmost = () => openModals.value.at(-1) === id;

  return { add, remove, isTopmost, openModals: readonly(openModals) };
}
````

Replace all of `components/Modal.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <transition name="modal-fade">
    <div
      v-if="open"
      :class="blurBackground ? 'backdrop-blur-sm' : ''"
      class="modal z-huge inset-0 flex items-center justify-center p-4"
      @pointerdown.self="clickOutsideClose && $emit('closeModal')"
    >
      <FocusScope trapped loop as-child @mount-auto-focus="focusFirstField">
        <div
          role="dialog"
          aria-modal="true"
          :aria-label="label"
          tabindex="-1"
          class="modal-panel bg-elevation-1 max-h-full overflow-auto py-5 pl-8 pr-6"
        >
          <slot name="content" />
        </div>
      </FocusScope>
    </div>
  </transition>
</template>

<script setup lang="ts">
import emitter from "@/utils/emitter";
import { FocusScope } from "radix-vue";

const props = withDefaults(
  defineProps<{
    open?: boolean;
    label?: string;
    blurBackground?: boolean;
    clickOutsideToClose?: boolean;
  }>(),
  {
    open: false,
    label: undefined,
    blurBackground: true,
    clickOutsideToClose: true,
  }
);

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "enterKeyPressed"): void;
}>();

const modalStack = useModalStack();
const clickOutsideClose = ref(props.clickOutsideToClose);

const preventOutsideClose = () => {
  clickOutsideClose.value = false;
};
const allowOutsideClose = () => {
  clickOutsideClose.value = true;
};

// Focus the field marked with data-autofocus, or the dialog itself
const focusFirstField = (event: Event) => {
  event.preventDefault();
  const panel = event.target as HTMLElement;
  const field = panel.querySelector<HTMLElement>("[data-autofocus]");
  (field ?? panel).focus();
};

const keyDownListener = (e: KeyboardEvent) => {
  if (!modalStack.isTopmost()) return;

  if (e.key === "Escape") {
    emit("closeModal");
  } else if (e.key === "Enter") {
    // Focused controls handle Enter themselves
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, [contenteditable]")) return;
    emit("enterKeyPressed");
  }
};

watch(
  () => props.open,
  (open) => {
    if (open) {
      clickOutsideClose.value = props.clickOutsideToClose;
      modalStack.add();
    } else {
      modalStack.remove();
    }
  },
  { immediate: true }
);

onMounted(() => {
  document.addEventListener("keydown", keyDownListener);
  emitter.on("modalPreventClickOutsideClose", preventOutsideClose);
  emitter.on("modalEnableClickOutsideClose", allowOutsideClose);
});

onBeforeUnmount(() => {
  modalStack.remove();
  document.removeEventListener("keydown", keyDownListener);
  emitter.off("modalPreventClickOutsideClose", preventOutsideClose);
  emitter.off("modalEnableClickOutsideClose", allowOutsideClose);
});
</script>

<style>
.modal {
  position: fixed;
  background-color: rgb(19 19 24 / 45%);
}

.modal-panel {
  border-radius: 16px;
  box-shadow: 0 16px 44px rgb(0 0 0 / 28%);
}

.modal-panel:focus-visible {
  outline: none;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity var(--motion-medium) ease-out;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

.z-huge {
  z-index: 10000000;
}
</style>
````

- [ ] **Step 4: Name each dialog and mark where focus starts**

Patch `components/modal/CardTags.vue`:

````diff
--- a/components/modal/CardTags.vue
+++ b/components/modal/CardTags.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal :click-outside-to-close="true" @closeModal="$emit('closeModal')">
+  <Modal :label="$t('modals.cardTags.title')" :click-outside-to-close="true" @closeModal="$emit('closeModal')">
     <template #content>
       <main class="h-[36rem] min-w-[32rem] max-w-3xl overflow-auto">
         <div class="flex flex-row items-start justify-between">
````

Patch `components/modal/Changelog.vue`:

````diff
--- a/components/modal/Changelog.vue
+++ b/components/modal/Changelog.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal :blur-background="false" @closeModal="$emit('closeModal')">
+  <Modal :label="$t('modals.changelog.title', { major: versionInfo.buildMajor, minor: versionInfo.buildMinor, revision: versionInfo.buildRevision })" :blur-background="false" @closeModal="$emit('closeModal')">
     <template #content>
       <main class="max-w-3xl">
         <div class="flex flex-row items-start justify-between">
````

Patch `components/modal/Confirmation.vue`:

````diff
--- a/components/modal/Confirmation.vue
+++ b/components/modal/Confirmation.vue
@@ -20,6 +20,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
   <Modal
+    :label="title || $t('modal.confirmation.sure')"
     :blur-background="false"
     @closeModal="closeModal()"
     @enterKeyPressed="
@@ -52,6 +53,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
             {{ closeButtonText || $t("modal.confirmation.negative") }}
           </button>
           <button
+            data-autofocus
             class="bg-accent text-buttons transition-button rounded-md px-4 py-2"
             @click="
               $emit('confirmAction', boardId);
````

Patch `components/modal/CustomBackground.vue`:

````diff
--- a/components/modal/CustomBackground.vue
+++ b/components/modal/CustomBackground.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal :click-outside-to-close="true" @closeModal="$emit('closeModal')">
+  <Modal :label="$t('modals.customBackground.title')" :click-outside-to-close="true" @closeModal="$emit('closeModal')">
     <template #content>
       <main class="min-h-[36rem] min-w-[32rem] max-w-3xl">
         <div class="flex flex-row items-start justify-between">
````

Patch `components/modal/EditCard.vue`:

````diff
--- a/components/modal/EditCard.vue
+++ b/components/modal/EditCard.vue
@@ -17,6 +17,7 @@ limitations under the License.
 
 <template>
   <Modal
+    :label="title"
     :blur-background="false"
     @closeModal="
       $emit('closeModal', columnID);
````

Patch `components/modal/Help.vue`:

````diff
--- a/components/modal/Help.vue
+++ b/components/modal/Help.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal @closeModal="$emit('closeModal')">
+  <Modal :label="$t('modals.help.title')" @closeModal="$emit('closeModal')">
     <template #content>
       <main class="h-38 max-w-3xl">
         <div class="flex flex-row items-start justify-between">
````

Patch `components/modal/NewBoard.vue`:

````diff
--- a/components/modal/NewBoard.vue
+++ b/components/modal/NewBoard.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal :blur-background="false" @closeModal="closeModal()">
+  <Modal :label="$t('modals.newBoard.title')" :blur-background="false" @closeModal="closeModal()">
     <template #content>
       <main class="min-w-[32rem] max-w-3xl">
         <form @submit.prevent="createNewBoard()">
@@ -38,7 +38,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
           }}</label>
           <input
             id="boardName"
-            ref="boardNameInput"
+            data-autofocus
             v-model="newBoardName"
             class="placeholder:text-dim-3-placeholder bg-elevation-2 border-elevation-3 border-accent-focus h-10 max-w-80 rounded-md border p-2 transition-colors duration-300 focus:border-2 focus:border-dotted focus:outline-none"
             maxlength="500"
@@ -134,20 +134,12 @@ const emit = defineEmits<{
 
 const { t } = useI18n();
 
-const boardNameInput: Ref<HTMLInputElement | null> = ref(null);
 const boardNameEmptyError = ref(false);
 
 const newBoardName = ref("");
 const exampleColumns = ref(false);
 const columns: Ref<Array<Column>> = ref(staticExampleColumns.map((column) => ({ title: column.title, id: generateUniqueID(), cards: [] })));
 
-onUpdated(() => {
-  nextTick(() => {
-    if (boardNameInput.value == null) return;
-    boardNameInput.value.focus();
-  });
-});
-
 const checkIfBoardNameEmpty = () => {
   nextTick(() => {
     if (newBoardName.value == null || !/\S/.test(newBoardName.value)) {
````

Patch `components/modal/RenameBoard.vue`:

````diff
--- a/components/modal/RenameBoard.vue
+++ b/components/modal/RenameBoard.vue
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
-  <Modal :blur-background="false" @closeModal="closeModal()">
+  <Modal :label="$t('modals.renameBoard.title')" :blur-background="false" @closeModal="closeModal()">
     <template #content>
       <main class="min-w-[32rem] max-w-3xl" @keypress.enter="renameBoard()">
         <div class="flex flex-row items-start justify-between">
@@ -37,13 +37,12 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
           }}</label>
           <input
             id="boardName"
-            ref="boardNameInput"
             v-model="newBoardName"
             class="placeholder:text-dim-3-placeholder bg-elevation-2 border-elevation-3 border-accent-focus h-10 max-w-80 rounded-md border p-2 transition-colors duration-300 focus:border-2 focus:border-dotted focus:outline-none"
             maxlength="500"
             :placeholder="$t('modals.renameBoard.placeholder')"
             type="text"
-            autofocus
+            data-autofocus
           />
         </section>
         <section
@@ -70,7 +69,6 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <script setup lang="ts">
 import type { Board } from "@/types/kanban-types";
-import type { Ref } from "vue";
 
 import emitter from "@/utils/emitter";
 import { XMarkIcon } from "@heroicons/vue/24/outline";
@@ -80,8 +78,6 @@ const emit = defineEmits<{
   (e: "renameBoard", boardId: string, newBoardName: string): void;
 }>();
 
-const boardNameInput: Ref<HTMLInputElement | null> = ref(null);
-
 const newBoardName = ref("");
 const boardId = ref("");
 
@@ -91,22 +87,10 @@ onMounted(() => {
     (params: { board: Board }) => {
       newBoardName.value = params.board.title;
       boardId.value = params.board.id;
-
-      setTimeout(() => {
-        if (boardNameInput.value == null) return;
-        boardNameInput.value.focus();
-      }, 200);
     }
   );
 });
 
-onUpdated(() => {
-  nextTick(() => {
-    if (boardNameInput.value == null) return;
-    boardNameInput.value.focus();
-  });
-});
-
 const renameBoard = () => {
   if (newBoardName.value == null || !/\S/.test(newBoardName.value)) return;
 
````

- [ ] **Step 5: Open dialogs with `:open` instead of `v-show`**

Patch `components/Sidebar.vue`:

````diff
--- a/components/Sidebar.vue
+++ b/components/Sidebar.vue
@@ -24,11 +24,11 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
   >
     <Teleport to=".default-layout">
       <ModalNewBoard
-        v-show="newBoardModalVisible"
+        :open="newBoardModalVisible"
         @closeModal="newBoardModalVisible = false"
       />
       <ModalHelp
-        v-show="showSidebarHelpModal"
+        :open="showSidebarHelpModal"
         @closeModal="showSidebarHelpModal = false"
       />
     </Teleport>
````

Patch `pages/index.vue`:

````diff
--- a/pages/index.vue
+++ b/pages/index.vue
@@ -21,13 +21,13 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <template>
   <div class="overflow-auto pl-8 pt-5">
     <ModalRenameBoard
-      v-show="renameBoardModalVisible"
+      :open="renameBoardModalVisible"
       @closeModal="renameBoardModalVisible = false"
       @renameBoard="renameBoard"
     />
 
     <ModalConfirmation
-      v-show="deleteBoardModalVisible"
+      :open="deleteBoardModalVisible"
       :close-button-text="$t('general.cancelAction')"
       :confirm-button-text="$t('general.deleteAction')"
       :description="
@@ -44,7 +44,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
     />
 
     <ModalChangelog
-      v-show="changelogModalVisible"
+      :open="changelogModalVisible"
       @closeModal="changelogModalVisible = false"
     />
 
````

Patch `pages/kanban/[id].vue`:

````diff
--- a/pages/kanban/[id].vue
+++ b/pages/kanban/[id].vue
@@ -22,7 +22,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
   <div v-if="boardContent" class="relative">
     <ModalCustomBackground
       v-if="bgImageLoaded"
-      v-show="showCustomBgModal"
+      :open="showCustomBgModal"
       :background="bgCustom"
       :bg-blur-prop="bgBlur"
       :bg-brightness-prop="bgBrightness"
@@ -33,7 +33,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @setBrightness="setBrightness"
     />
     <ModalCardTags
-      v-show="editTagModalVisible"
+      :open="editTagModalVisible"
       :tags="boardContent?.globalTags ?? []"
       @closeModal="editTagModalVisible = false"
       @setTagColor="board.setGlobalTagColor"
@@ -41,7 +41,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @updateTagName="board.updateGlobalTagName"
     />
     <ModalEditCard
-      v-show="editCardModalVisible"
+      :open="editCardModalVisible"
       :card="currentlyActiveCardInfo.card"
       :column-id="currentlyActiveCardInfo.columnId"
       :global-tags="boardContent?.globalTags ?? []"
@@ -56,12 +56,12 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @openTagEdit="editTagModalVisible = true"
     />
     <ModalRenameBoard
-      v-show="renameBoardModalVisible"
+      :open="renameBoardModalVisible"
       @closeModal="renameBoardModalVisible = false"
       @renameBoard="(_, title) => board.renameBoard(title)"
     />
     <ModalConfirmation
-      v-show="deleteBoardModalVisible"
+      :open="deleteBoardModalVisible"
       close-button-text="Cancel"
       confirm-button-text="Delete"
       description="Are you sure you want to delete the board? This action is irreverisble."
@@ -70,7 +70,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @confirmAction="deleteBoard"
     />
     <ModalConfirmation
-      v-show="removeColumnModalVisible"
+      :open="removeColumnModalVisible"
       close-button-text="Cancel"
       confirm-button-text="Delete"
       description="Are you sure you want to delete this column? This action is irreverisble."
@@ -79,7 +79,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @confirmAction="columnRemoveDialog.confirm(true)"
     />
     <ModalConfirmation
-      v-show="removeCardModalVisible"
+      :open="removeCardModalVisible"
       close-button-text="Cancel"
       confirm-button-text="Delete"
       description="Are you sure you want to delete this card? This action is irreverisble."
@@ -88,7 +88,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       @confirmAction="cardRemoveDialog.confirm(true)"
     />
     <ModalConfirmation
-      v-show="removeAllColumnCardsModalVisible"
+      :open="removeAllColumnCardsModalVisible"
       :close-button-text="$t('general.cancelAction')"
       :confirm-button-text="$t('general.deleteAction')"
       :title="$t('components.kanban.card.deleteAllColumnCardsConfirmationTitle') + '?'"
````

Patch `pages/settings.vue`:

````diff
--- a/pages/settings.vue
+++ b/pages/settings.vue
@@ -21,7 +21,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <template>
   <main id="settings" class="overflow-auto pl-8 pt-6">
     <ModalConfirmation
-      v-show="deleteBoardModalVisible"
+      :open="deleteBoardModalVisible"
       :close-button-text="$t('general.cancelAction')"
       :confirm-button-text="
         $t('pages.settings.deleteAllDataConfirmationAction')
````

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm exec playwright test --project=chromium`
Expected: 34 unit tests and 7 browser tests pass.

- [ ] **Step 7: Commit**

```bash
git add components/Modal.vue components/Sidebar.vue components/modal/CardTags.vue components/modal/Changelog.vue components/modal/Confirmation.vue components/modal/CustomBackground.vue components/modal/EditCard.vue components/modal/Help.vue components/modal/NewBoard.vue components/modal/RenameBoard.vue composables/useModalStack.ts pages/index.vue 'pages/kanban/[id].vue' pages/settings.vue test/e2e/dialogs.spec.ts
git commit -m "feat(ui): keep focus inside dialogs and close only the top one"
```

---

### Task 4: Creating a board

**Files:**
- Create: `components/NewBoardForm.vue`
- Create: `stores/boards.spec.ts`
- Create: `test/e2e/new-board.spec.ts`
- Modify: `components/modal/NewBoard.vue`
- Modify: `i18n/locales/en.json`
- Modify: `pages/index.vue`
- Modify: `stores/boards.ts`
- Modify: `utils/emitter.ts`

**Interfaces:**
- Consumes: `Modal` from Task 3; the button and field classes from Task 2.
- Produces: `boardsStore.createBoard(title: string, columns: Column[]): string`, which returns the new board's ID. `<NewBoardForm @create="(title, columns) => …">` with an `actions` slot.

Creating a board only worked while Home was open, because Home did the work. The store does it now, and the new board opens straight away. Two boards made from the example also used to share the same cards; each now gets its own copies.

- [ ] **Step 1: Write the failing tests**

Create `stores/boards.spec.ts`:

````ts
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

import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { useBoardsStore } from "./boards";

describe("boards store", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("creates a board and returns its ID", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", [{ id: "c1", title: "Todo", cards: [] }]);

    expect(store.boardById(id)).toMatchObject({ id, title: "Trip" });
    expect(store.boardById(id)?.columns).toHaveLength(1);
    expect(store.boardById(id)?.createdAt).toBeInstanceOf(Date);
  });
});
````

Create `test/e2e/new-board.spec.ts`:

````ts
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

import { expect, savedData, test } from "./fixtures";

test("a new board opens as soon as it is created", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation").getByRole("button", { name: /new board/i }).click();
  await expect(page.getByLabel("Board name")).toBeFocused();

  await page.getByRole("button", { name: "Create Board" }).click();
  await expect(page.getByText("Board name cannot be empty")).toBeVisible();

  await page.getByLabel("Board name").fill("Trip to Lisbon");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Trip to Lisbon" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doing" })).toBeVisible();

  await expect
    .poll(async () => ((await savedData(page)).boards as { title: string }[]).map((b) => b.title))
    .toContain("Trip to Lisbon");
});

test("two example boards do not share cards", async ({ page }) => {
  for (const name of ["First trip", "Second trip"]) {
    await page.goto("/");
    await page.getByRole("navigation").getByRole("button", { name: /new board/i }).click();
    await page.getByLabel("Board name").fill(name);
    await page.getByLabel("Create example columns and cards").check();
    await page.getByRole("button", { name: "Create Board" }).click();
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await expect
    .poll(async () => {
      const boards = (await savedData(page)).boards as { columns: { cards: { id: string }[] }[] }[];
      const ids = boards.slice(-2).flatMap((b) => b.columns.flatMap((c) => c.cards.map((x) => x.id)));
      return [ids.length, new Set(ids).size];
    })
    .toEqual([6, 6]);
});
````

- [ ] **Step 2: Check that they fail**

Run: `pnpm test; pnpm exec playwright test --project=chromium`
Expected: `creates a board and returns its ID` fails, and both tests in `new-board.spec.ts` fail.

- [ ] **Step 3: Add the store action**

Patch `stores/boards.ts`:

````diff
--- a/stores/boards.ts
+++ b/stores/boards.ts
@@ -22,6 +22,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import { defineStore } from "pinia";
 import type { Board, Column, Card, Tag } from "@/types/kanban-types";
 import { useTauriStore } from "@/stores/tauriStore";
+import { getContrast } from "@/utils/colorUtils";
 import { generateUniqueID } from "@/utils/idGenerator";
 
 type Pin = { id: string; title: string; pinIcon?: string; pinIconText?: string };
@@ -66,6 +67,12 @@ export const useBoardsStore = defineStore("boards", {
     },
 
     // Board CRUD
+    createBoard(title: string, columns: Column[]): string {
+      const now = new Date();
+      const id = generateUniqueID();
+      this.boards.push({ id, title, columns, createdAt: now, lastEdited: now });
+      return id;
+    },
     upsertBoard(board: Board) {
       const i = this.boards.findIndex(b => b.id === board.id);
       board.lastEdited = new Date();
````

- [ ] **Step 4: Build the form and dialog**

Create `components/NewBoardForm.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <form class="flex flex-col gap-5" @submit.prevent="submit">
    <div class="flex flex-col gap-1.5">
      <label class="font-semibold" for="boardName">{{ $t("modals.newBoard.name") }}</label>
      <input
        id="boardName"
        v-model="title"
        data-autofocus
        class="field h-11 px-3"
        maxlength="500"
        :placeholder="$t('modals.newBoard.placeholder')"
        type="text"
        :aria-invalid="showError"
        aria-describedby="boardNameError"
        @input="showError = false"
      >
      <p v-if="showError" id="boardNameError" class="text-danger text-sm">
        {{ $t("modals.newBoard.boardNameEmptyError") }}
      </p>
    </div>

    <fieldset v-if="!withExamples" class="flex flex-col gap-1.5">
      <legend class="mb-1.5 font-semibold">{{ $t("modals.newBoard.columns") }}</legend>
      <div class="flex flex-wrap gap-2">
        <div v-for="(column, index) in columns" :key="column.id" class="relative w-36">
          <input
            v-model="column.title"
            class="field h-10 w-full pl-3 pr-9"
            type="text"
            :aria-label="$t('modals.newBoard.columnName', { number: index + 1 })"
          >
          <button
            type="button"
            class="icon-button absolute right-1 top-1 size-8"
            :aria-label="$t('modals.newBoard.removeColumn', { columnName: column.title })"
            @click="columns.splice(index, 1)"
          >
            <PhX class="size-4" />
          </button>
        </div>
        <button
          type="button"
          class="icon-button border-elevation-3 size-10 border"
          :aria-label="$t('modals.newBoard.addColumn')"
          @click="addColumn"
        >
          <PhPlus class="size-4" />
        </button>
      </div>
    </fieldset>

    <label class="text-dim-2 flex w-fit cursor-pointer items-center gap-2.5">
      <input v-model="withExamples" class="checkbox" type="checkbox">
      {{ $t("modals.newBoard.exampleColumns") }}
    </label>

    <div class="flex items-center gap-3">
      <button class="primary-button h-10 px-5" type="submit">
        {{ $t("modals.newBoard.createBoardAction") }}
      </button>
      <slot name="actions" />
    </div>
  </form>
</template>

<script setup lang="ts">
import type { Column } from "@/types/kanban-types";
import { exampleColumns } from "@/utils/exampleData";
import { generateUniqueID } from "@/utils/idGenerator";
import { PhPlus, PhX } from "@phosphor-icons/vue";

const emit = defineEmits<{
  (e: "create", title: string, columns: Column[]): void;
}>();

const { t } = useI18n();

const title = ref("");
const showError = ref(false);
const withExamples = ref(false);
const columns = ref<Column[]>(
  exampleColumns.map((column) => ({ id: generateUniqueID(), title: column.title, cards: [] }))
);

const addColumn = () => {
  columns.value.push({
    id: generateUniqueID(),
    title: t("modals.newBoard.newColumn"),
    cards: [],
  });
};

// Every board needs its own cards and IDs, so never hand out the shared example
const copyExampleColumns = (): Column[] =>
  exampleColumns.map((column) => ({
    id: generateUniqueID(),
    title: column.title,
    cards: column.cards.map((card) => ({ ...card, id: generateUniqueID() })),
  }));

const submit = () => {
  if (!title.value.trim()) {
    showError.value = true;
    return;
  }
  emit("create", title.value, withExamples.value ? copyExampleColumns() : columns.value);
};
</script>
````

Replace all of `components/modal/NewBoard.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <Modal :label="$t('modals.newBoard.title')" :blur-background="false" @closeModal="$emit('closeModal')">
    <template #content>
      <div class="w-[32rem] max-w-full">
        <h1 class="mb-5 text-2xl font-semibold">{{ $t("modals.newBoard.title") }}</h1>
        <NewBoardForm @create="createBoard">
          <template #actions>
            <button class="quiet-button h-10 px-3" type="button" @click="$emit('closeModal')">
              {{ $t("general.cancelAction") }}
            </button>
          </template>
        </NewBoardForm>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Column } from "@/types/kanban-types";

const emit = defineEmits<{
  (e: "closeModal"): void;
}>();

const router = useRouter();
const boardsStore = useBoardsStore();

const createBoard = async (title: string, columns: Column[]) => {
  const id = boardsStore.createBoard(title, columns);
  emit("closeModal");
  await router.push(`/kanban/${id}`);
};
</script>
````

Patch `i18n/locales/en.json`:

````diff
--- a/i18n/locales/en.json
+++ b/i18n/locales/en.json
@@ -244,7 +244,10 @@
       "newColumn": "New Column",
       "createBoardAction": "Create Board",
       "boardNameEmptyError": "Board name cannot be empty",
-      "placeholder": "Enter a name for the board"
+      "placeholder": "Enter a name for the board",
+      "addColumn": "Add column",
+      "columnName": "Column {number} name",
+      "removeColumn": "Remove column {columnName}"
     },
     "renameBoard": {
       "title": "Rename board",
````

- [ ] **Step 5: Remove the old path through Home**

Patch `pages/index.vue`:

````diff
--- a/pages/index.vue
+++ b/pages/index.vue
@@ -283,7 +283,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 </template>
 
 <script setup lang="ts">
-import type { Board, Column } from "@/types/kanban-types";
+import type { Board } from "@/types/kanban-types";
 
 import emitter from "@/utils/emitter";
 import { ChevronDownIcon, MagnifyingGlassIcon, XMarkIcon } from "@heroicons/vue/24/outline";
@@ -340,10 +340,6 @@ const noResultsText = computed(() => {
   return result === key ? "No boards match your search." : result;
 });
 
-const handleCreateBoard = async ({ columns, title }: { columns?: Column[]; title: string }) => {
-  await createNewBoard(title, columns);
-};
-
 const visibleBoards = computed(() => {
   if (!boards) return;
 
@@ -357,8 +353,6 @@ const visibleBoards = computed(() => {
 });
 
 onMounted(async () => {
-  emitter.on("createBoard", handleCreateBoard);
-
   nextTick(async () => {
     console.log("Checking if changelog needs to be shown...");
     const showChangelog = await layoutSettings.shouldDisplayChangelog();
@@ -376,10 +370,6 @@ onMounted(async () => {
 });
 
 onBeforeUnmount(() => {
-  // Make sure we properly remove our event listeners
-  emitter.off("createBoard", handleCreateBoard);
-  emitter.off("openChangelogModal");
-
   // show back arrow on sidebar for any other menu except home page
   layoutSettings.onHomePageLeave();
 });
@@ -394,18 +384,6 @@ const getSortedBoards = (boards: Board[], sortingOption: string, reverseSort: bo
   else return sortedBoards;
 };
 
-const createNewBoard = async (title: string, columns?: Column[]) => {
-  const board: Board = {
-    columns: columns || exampleColumns.map((column) => ({ ...column, id: generateUniqueID() })),
-    id: generateUniqueID(),
-    lastEdited: new Date(),
-    createdAt: new Date(),
-    title: title,
-  };
-
-  boardsStore.upsertBoard(board);
-};
-
 const renameBoardModal = (id: string) => {
   if (!boards.value) return;
 
````

Patch `utils/emitter.ts`:

````diff
--- a/utils/emitter.ts
+++ b/utils/emitter.ts
@@ -19,7 +19,7 @@ You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */
 
-import type { Board, Column } from "@/types/kanban-types";
+import type { Board } from "@/types/kanban-types";
 
 import mitt from "mitt";
 
@@ -28,8 +28,6 @@ type Events = {
   columnDraggingOff: void;
   columnDraggingOn: void;
 
-  createBoard: { columns?: Array<Column>; title: string };
-
   enableColumnCardAddMode: string;
   enableColumnTitleEditing: string;
 
````

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm exec playwright test --project=chromium`
Expected: 35 unit tests and 9 browser tests pass.

- [ ] **Step 7: Commit**

```bash
git add components/NewBoardForm.vue components/modal/NewBoard.vue i18n/locales/en.json pages/index.vue stores/boards.spec.ts stores/boards.ts test/e2e/new-board.spec.ts utils/emitter.ts
git commit -m "feat(boards): create a board in one place and open it"
```

---

### Task 5: The sidebar

**Files:**
- Create: `components/SidebarItem.vue`
- Create: `test/e2e/sidebar.spec.ts`
- Modify: `components/PinnedItem.vue`
- Modify: `components/Sidebar.vue`
- Modify: `i18n/locales/en.json`
- Modify: `layouts/default.vue`
- Modify: `pages/import.vue`
- Modify: `pages/index.vue`
- Modify: `pages/kanban/[id].vue`
- Modify: `stores/boards.spec.ts`
- Modify: `stores/boards.ts`
- Modify: `stores/layout.ts`
- Modify: `stores/settings.ts`
- Modify: `types/json-schemas.ts`
- Delete: `components/PinnedBar.vue`

**Interfaces:**
- Consumes: `NewBoard` dialog from Task 4.
- Produces: `boardsStore.recentBoards` (unpinned, newest first, at most five), `settings.sidebarCollapsed`, `settings.setSidebarCollapsed(value)`, `<SidebarItem :label :collapsed :to :active>`.

The sidebar is 232px open and 64px collapsed. Windows narrower than 900px collapse it without changing the saved choice. The setting is also added to export and import. `disableSpellcheck` was saved but never loaded; that is fixed here because it is the same function.

- [ ] **Step 1: Write the failing tests**

Patch `stores/boards.spec.ts`:

````diff
--- a/stores/boards.spec.ts
+++ b/stores/boards.spec.ts
@@ -34,4 +34,23 @@ describe("boards store", () => {
     expect(store.boardById(id)?.columns).toHaveLength(1);
     expect(store.boardById(id)?.createdAt).toBeInstanceOf(Date);
   });
+
+  it("lists recent boards newest first, without pinned ones", () => {
+    const store = useBoardsStore();
+    store.boards = [
+      { id: "old", title: "Old", columns: [], lastEdited: "2026-01-01T00:00:00Z" },
+      { id: "new", title: "New", columns: [], lastEdited: new Date("2026-03-01") },
+      { id: "pin", title: "Pin", columns: [], lastEdited: "2026-04-01T00:00:00Z" },
+      { id: "none", title: "No date", columns: [] },
+    ];
+    store.pins = [{ id: "pin", title: "Pin" }];
+
+    expect(store.recentBoards.map((b) => b.id)).toEqual(["new", "old", "none"]);
+  });
+
+  it("lists at most five recent boards", () => {
+    const store = useBoardsStore();
+    for (let i = 0; i < 7; i++) store.createBoard(`Board ${i}`, []);
+    expect(store.recentBoards).toHaveLength(5);
+  });
 });
````

Create `test/e2e/sidebar.spec.ts`:

````ts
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

import { expect, savedData, test } from "./fixtures";

const nav = "navigation";

test("the sidebar opens pinned and recent boards", async ({ page }) => {
  await page.goto("/");
  const sidebar = page.getByRole(nav);
  await sidebar.getByRole("link", { name: "Product Launch" }).click();
  await expect(page).toHaveURL(/kanban\/launch/);
  await expect(sidebar.getByRole("link", { name: "Product Launch" })).toHaveAttribute("aria-current", "page");

  await sidebar.getByRole("link", { name: "Reading List" }).click();
  await expect(page).toHaveURL(/kanban\/reading/);
  await expect(page.getByRole("heading", { name: "Reading List" })).toBeVisible();
});

test("New board is available on every page", async ({ page }) => {
  for (const path of ["/kanban/launch", "/settings", "/import"]) {
    await page.goto(path);
    await page.getByRole(nav).getByRole("button", { name: "New board" }).click();
    await expect(page.getByLabel("Board name")).toBeFocused();
  }
});

test("the sidebar stays collapsed after a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
  await expect.poll(async () => (await savedData(page)).sidebarCollapsed).toBe(true);

  await page.reload();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
});

test("a narrow window collapses the sidebar without saving that", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/");
  await expect(page.getByRole(nav).getByRole("link", { name: "Product Launch" })).toBeVisible();
  await expect(page.getByRole(nav).getByText("Recent")).toHaveCount(0);
  expect((await savedData(page)).sidebarCollapsed).toBeUndefined();
});
````

- [ ] **Step 2: Check that they fail**

Run: `pnpm test; pnpm exec playwright test --project=chromium`
Expected: 2 unit tests about recent boards fail, and 2 tests in `sidebar.spec.ts` fail. The other two sidebar tests already pass and guard against regressions.

- [ ] **Step 3: Add recent boards and the saved setting**

Patch `stores/boards.ts`:

````diff
--- a/stores/boards.ts
+++ b/stores/boards.ts
@@ -36,6 +36,14 @@ export const useBoardsStore = defineStore("boards", {
   getters: {
     boardById: (state) => (id: string) => state.boards.find(b => b.id === id) ?? null,
     isPinned: (state) => (id: string) => !!state.pins.find(p => p.id === id),
+    recentBoards: (state): Board[] => {
+      const pinned = new Set(state.pins.map(p => p.id));
+      const editedAt = (b: Board) => (b.lastEdited ? new Date(b.lastEdited).getTime() : 0);
+      return state.boards
+        .filter(b => !pinned.has(b.id))
+        .sort((a, b) => editedAt(b) - editedAt(a))
+        .slice(0, 5);
+    },
   },
   actions: {
     async init() {
````

Patch `stores/settings.ts`:

````diff
--- a/stores/settings.ts
+++ b/stores/settings.ts
@@ -32,6 +32,7 @@ export const useSettingsStore = defineStore("settings", {
     const animationsEnabled = ref(true);
     const autostartEnabled = ref(false);
     const disableSpellcheck = ref(false);
+    const sidebarCollapsed = ref(false);
 
     /* Global board settings */
     const columnZoomLevel = ref(0);
@@ -44,6 +45,7 @@ export const useSettingsStore = defineStore("settings", {
   animationsEnabled,
   autostartEnabled,
   disableSpellcheck,
+  sidebarCollapsed,
 
   columnZoomLevel,
   addToTopOfColumnButtonEnabled,
@@ -63,6 +65,9 @@ export const useSettingsStore = defineStore("settings", {
       const animationsEnabledSaved: boolean = await store.get("animationsEnabled") ?? true;
       const autostartEnabledSaved: boolean = await isEnabled() ?? false;
 
+      const disableSpellcheckSaved: boolean = await store.get("disableSpellcheck") ?? false;
+      const sidebarCollapsedSaved: boolean = await store.get("sidebarCollapsed") ?? false;
+
       const columnZoomLevelSaved: number = await store.get("columnZoomLevel") ?? 0;
       const addToTopOfColumnButtonEnabledSaved: boolean = await store.get("addToTopOfColumnButtonEnabled") ?? false;
       const displayColumnCardCountEnabledSaved: boolean = await store.get("displayColumnCardCountEnabled") ?? false;
@@ -77,6 +82,8 @@ export const useSettingsStore = defineStore("settings", {
       this.locale = localeSaved;
       this.animationsEnabled = animationsEnabledSaved;
       this.autostartEnabled = autostartEnabledSaved;
+      this.disableSpellcheck = disableSpellcheckSaved;
+      this.sidebarCollapsed = sidebarCollapsedSaved;
       this.columnZoomLevel = columnZoomLevelSaved;
       this.addToTopOfColumnButtonEnabled = addToTopOfColumnButtonEnabledSaved;
       this.displayColumnCardCountEnabled = displayColumnCardCountEnabledSaved;
@@ -137,6 +144,11 @@ export const useSettingsStore = defineStore("settings", {
       await useTauriStore().store.set("disableSpellcheck", value);
     },
 
+    async setSidebarCollapsed(value: boolean) {
+      this.sidebarCollapsed = value;
+      await useTauriStore().store.set("sidebarCollapsed", value);
+    },
+
     async setColumnZoomLevel(value: number) {
       this.columnZoomLevel = value;
       await useTauriStore().store.set("columnZoomLevel", value);
````

Patch `stores/layout.ts`:

````diff
--- a/stores/layout.ts
+++ b/stores/layout.ts
@@ -26,8 +26,6 @@ export const useLayoutStore = defineStore("layout", {
   state: () => {
     /* Sidebar settings */
     const showSidebarHelpModal = ref(false);
-    const showSidebarBackArrow = ref(false);
-    const showSidebarAddButton = ref(true);
 
     // TODO: add logic for drag and drop disable (do this at some later point)
 
@@ -36,8 +34,6 @@ export const useLayoutStore = defineStore("layout", {
 
     return {
       showSidebarHelpModal,
-      showSidebarBackArrow,
-      showSidebarAddButton,
 
       lastInstalledVersion
     }
@@ -52,16 +48,6 @@ export const useLayoutStore = defineStore("layout", {
       this.lastInstalledVersion = lastInstalledVersionSaved;
     },
 
-    onHomePageLeave() {
-      this.showSidebarAddButton = false;
-      this.showSidebarBackArrow = true;
-    },
-
-    onHomePageEnter() {
-      this.showSidebarAddButton = true;
-      this.showSidebarBackArrow = false;
-    },
-
     async shouldDisplayChangelog() {
       if (this.lastInstalledVersion === null) {
         await this.loadLayoutSettings();
````

Patch `types/json-schemas.ts`:

````diff
--- a/types/json-schemas.ts
+++ b/types/json-schemas.ts
@@ -103,6 +103,7 @@ export const kanriJsonSchema = z.object({
   reverseSorting: z.boolean().optional().nullable(),
   addToTopOfColumnButtonEnabled: z.boolean().optional().nullable(),
   displayColumnCardCountEnabled: z.boolean().optional().nullable(),
+  sidebarCollapsed: z.boolean().optional().nullable(),
   // If enabled, newly created due dates default to relative countdown mode
   defaultRelativeDueDatesEnabled: z.boolean().optional().nullable(),
   pins: z
````

Patch `pages/import.vue`:

````diff
--- a/pages/import.vue
+++ b/pages/import.vue
@@ -223,6 +223,7 @@ const exportJSON = async () => {
   const displayColumnCardCountEnabled = await store.get(
     "displayColumnCardCountEnabled"
   );
+  const sidebarCollapsed = await store.get("sidebarCollapsed");
 
   const fileContents = JSON.stringify(
     {
@@ -239,6 +240,7 @@ const exportJSON = async () => {
       defaultRelativeDueDatesEnabled,
       addToTopOfColumnButtonEnabled,
       displayColumnCardCountEnabled,
+      sidebarCollapsed,
     },
     null,
     2
@@ -362,6 +364,9 @@ const importFromKanriFull = async () => {
     "displayColumnCardCountEnabled",
     zodParsed.displayColumnCardCountEnabled
   );
+  if (typeof zodParsed.sidebarCollapsed === "boolean") {
+    store.set("sidebarCollapsed", zodParsed.sidebarCollapsed);
+  }
 
   globalSettingsStore.loadSettings();
   theme.loadThemeSettings();
````

- [ ] **Step 4: Build the sidebar**

Patch `i18n/locales/en.json`:

````diff
--- a/i18n/locales/en.json
+++ b/i18n/locales/en.json
@@ -138,11 +138,15 @@
     },
     "sidebar": {
       "home": "Home",
-      "back": "Back",
-      "createNewBoard": "Create a new board",
-      "importExport": "Import/Export",
-      "help": "Help",
-      "settings": "Settings"
+      "importExport": "Import and export",
+      "help": "Help and shortcuts",
+      "settings": "Settings",
+      "label": "Main navigation",
+      "newBoard": "New board",
+      "pinned": "Pinned",
+      "recent": "Recent",
+      "collapse": "Collapse sidebar",
+      "expand": "Expand sidebar"
     },
     "kanban": {
       "column": {
````

Create `components/SidebarItem.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <component
    :is="to ? NuxtLink : 'button'"
    v-bind="to ? { to } : { type: 'button' }"
    :title="label"
    :aria-label="collapsed ? label : undefined"
    :aria-current="active ? 'page' : undefined"
    class="sidebar-item"
    :class="{ 'is-active': active, 'is-collapsed': collapsed }"
  >
    <span class="flex size-5 shrink-0 items-center justify-center"><slot /></span>
    <span v-if="!collapsed" class="truncate">{{ label }}</span>
  </component>
</template>

<script setup lang="ts">
import { NuxtLink } from "#components";

defineProps<{
  label: string;
  collapsed: boolean;
  to?: string;
  active?: boolean;
}>();
</script>

<style scoped>
.sidebar-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 34px;
  flex-shrink: 0;
  padding: 0 10px;
  border-radius: 8px;
  color: var(--text-mid);
  text-align: left;
  transition: background-color var(--motion-fast);
}

.sidebar-item:hover {
  background-color: var(--surface-hover);
}

.sidebar-item.is-active {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
  font-weight: 600;
}

.sidebar-item.is-collapsed {
  width: 40px;
  height: 40px;
  justify-content: center;
  padding: 0;
}
</style>
````

Patch `components/PinnedItem.vue`:

````diff
--- a/components/PinnedItem.vue
+++ b/components/PinnedItem.vue
@@ -20,36 +20,19 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <template>
   <ContextMenuRoot>
-    <ContextMenuTrigger>
-      <Tooltip v-if="isActive" :label="props.board.title">
-        <template #trigger>
-          <nuxt-link :to="'/kanban/' + props.board.id">
-            <div class="bg-elevation-3 transition-button rounded-md p-2">
-              <span
-                v-if="customChar"
-                class="flex size-7 items-center justify-center text-[20px] leading-none"
-                >{{ customChar }}</span
-              >
-              <component :is="selectedIcon" v-else class="size-7" />
-            </div>
-          </nuxt-link>
-        </template>
-      </Tooltip>
-
-      <Tooltip v-else :label="props.board.title">
-        <template #trigger>
-          <nuxt-link :to="'/kanban/' + props.board.id">
-            <div class="bg-elevation-2-hover transition-button rounded-md p-2">
-              <span
-                v-if="customChar"
-                class="flex size-7 items-center justify-center text-[20px] leading-none"
-                >{{ customChar }}</span
-              >
-              <component :is="selectedIcon" v-else class="size-7" />
-            </div>
-          </nuxt-link>
-        </template>
-      </Tooltip>
+    <ContextMenuTrigger as-child>
+      <div :class="collapsed ? '' : 'w-full'">
+        <SidebarItem
+          :to="`/kanban/${props.board.id}`"
+          :label="props.board.title"
+          :collapsed="collapsed"
+          :active="isActive"
+        >
+          <span v-if="customChar" class="text-base leading-none">{{ customChar }}</span>
+          <PhKanban v-else-if="!props.board.pinIcon" class="size-[18px]" />
+          <component :is="selectedIcon" v-else class="size-[18px]" />
+        </SidebarItem>
+      </div>
     </ContextMenuTrigger>
 
     <ContextMenuPortal to=".default-layout">
@@ -179,6 +162,7 @@ import {
   ContextMenuSeparator,
   ContextMenuTrigger,
 } from "radix-vue";
+import { PhKanban } from "@phosphor-icons/vue";
 import type { Component } from "vue";
 import {
   availableIcons,
@@ -190,6 +174,7 @@ import {
 const props = defineProps<{
   board: { id: string; title: string; pinIcon?: string; pinIconText?: string };
   isActive: boolean;
+  collapsed: boolean;
 }>();
 
 const emit = defineEmits([
````

Replace all of `components/Sidebar.vue`:

````vue
<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <nav
    class="sidebar"
    :class="{ 'is-collapsed': collapsed }"
    :aria-label="$t('components.sidebar.label')"
  >
    <Teleport to=".default-layout">
      <ModalNewBoard
        :open="newBoardModalVisible"
        @closeModal="newBoardModalVisible = false"
      />
      <ModalHelp
        :open="showSidebarHelpModal"
        @closeModal="showSidebarHelpModal = false"
      />
    </Teleport>

    <div class="mb-3 flex h-8 shrink-0 items-center gap-2.5" :class="collapsed ? '' : 'w-full pl-2.5'">
      <IconKanri class="text-accent-logo-icon size-[22px] shrink-0" aria-hidden="true" />
      <template v-if="!collapsed">
        <span class="flex-1 text-base font-semibold">Kanri</span>
        <button
          class="icon-button size-8"
          :aria-label="$t('components.sidebar.collapse')"
          :title="$t('components.sidebar.collapse')"
          @click="settings.setSidebarCollapsed(true)"
        >
          <PhSidebarSimple class="size-[18px]" />
        </button>
      </template>
    </div>

    <button
      class="primary-button mb-2 flex shrink-0 items-center justify-center gap-2"
      :class="collapsed ? 'size-10' : 'h-[38px] w-full'"
      :aria-label="collapsed ? $t('components.sidebar.newBoard') : undefined"
      :title="collapsed ? $t('components.sidebar.newBoard') : undefined"
      @click="newBoardModalVisible = true"
    >
      <PhPlus weight="bold" class="size-4" />
      <span v-if="!collapsed">{{ $t("components.sidebar.newBoard") }}</span>
    </button>

    <SidebarItem to="/" :label="$t('components.sidebar.home')" :collapsed="collapsed" :active="route.path === '/'">
      <PhHouse class="size-[18px]" />
    </SidebarItem>

    <div class="custom-scrollbar-hidden flex min-h-0 w-full flex-1 flex-col gap-0.5 overflow-y-auto" :class="collapsed ? 'items-center pt-2' : ''">
      <template v-if="pins.length > 0">
        <h2 v-if="!collapsed" class="sidebar-heading">{{ $t("components.sidebar.pinned") }}</h2>
        <PinnedItem
          v-for="pin in pins"
          :key="pin.id"
          :board="pin"
          :collapsed="collapsed"
          :is-active="pin.id === currentBoardId"
          @setPinIcon="setPinIcon"
          @setPinTextIcon="setPinTextIcon"
          @clearPinIcon="clearPinIcon"
          @unpin="boardsStore.togglePin"
        />
      </template>

      <template v-if="!collapsed && recentBoards.length > 0">
        <h2 class="sidebar-heading">{{ $t("components.sidebar.recent") }}</h2>
        <SidebarItem
          v-for="board in recentBoards"
          :key="board.id"
          :to="`/kanban/${board.id}`"
          :label="board.title"
          :collapsed="false"
          :active="board.id === currentBoardId"
        >
          <PhKanban class="size-[18px]" />
        </SidebarItem>
      </template>
    </div>

    <SidebarItem
      v-if="collapsed && !isNarrow"
      :label="$t('components.sidebar.expand')"
      collapsed
      @click="settings.setSidebarCollapsed(false)"
    >
      <PhSidebarSimple class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/import" :label="$t('components.sidebar.importExport')" :collapsed="collapsed" :active="route.path === '/import'">
      <PhArrowsLeftRight class="size-[18px]" />
    </SidebarItem>
    <SidebarItem :label="$t('components.sidebar.help')" :collapsed="collapsed" @click="showSidebarHelpModal = true">
      <PhQuestion class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/settings" :label="$t('components.sidebar.settings')" :collapsed="collapsed" :active="route.path === '/settings'">
      <PhGearSix class="size-[18px]" />
    </SidebarItem>
  </nav>
</template>

<script setup lang="ts">
import {
  PhArrowsLeftRight,
  PhGearSix,
  PhHouse,
  PhKanban,
  PhPlus,
  PhQuestion,
  PhSidebarSimple,
} from "@phosphor-icons/vue";

const route = useRoute();
const settings = useSettingsStore();
const boardsStore = useBoardsStore();
const { pins, recentBoards } = storeToRefs(boardsStore);
const { showSidebarHelpModal } = storeToRefs(useLayoutStore());

const isNarrow = useMediaQuery("(max-width: 899px)");
const collapsed = computed(() => isNarrow.value || settings.sidebarCollapsed);
const currentBoardId = computed(() =>
  route.path.startsWith("/kanban/") ? String(route.params.id) : ""
);

const newBoardModalVisible = ref(false);

const setPinIcon = (id: string, pinIcon: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = pinIcon;
    pin.pinIconText = undefined;
  });

const setPinTextIcon = (id: string, pinIconText: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = undefined;
    pin.pinIconText = pinIconText;
  });

const clearPinIcon = (id: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = undefined;
    pin.pinIconText = undefined;
  });

useEventListener(document, "keydown", (e: KeyboardEvent) => {
  if (e.key === "F1") showSidebarHelpModal.value = true;
});
</script>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 2px;
  width: 232px;
  height: 100%;
  padding: 16px 12px;
  overflow: hidden;
  background-color: var(--surface-sidebar);
  border-right: 1px solid var(--border);
  transition: width var(--motion-medium) ease;
}

.sidebar.is-collapsed {
  width: 64px;
  align-items: center;
}

.sidebar-heading {
  padding: 16px 10px 4px;
  color: var(--text-dim);
  font-size: 12px;
  font-weight: 600;
}
</style>
````

Run: `git rm components/PinnedBar.vue`

- [ ] **Step 5: Give the sidebar its own space in the layout**

Patch `layouts/default.vue`:

````diff
--- a/layouts/default.vue
+++ b/layouts/default.vue
@@ -25,8 +25,8 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
     class="default-layout flex h-screen overflow-hidden"
   >
     <template v-if="ready">
-      <Sidebar class="fixed left-0 w-8" />
-      <div class="custom-scrollbar ml-16 min-w-0 flex-1 overflow-auto">
+      <Sidebar />
+      <div class="custom-scrollbar min-w-0 flex-1 overflow-auto">
         <slot />
       </div>
     </template>
````

Patch `pages/index.vue`:

````diff
--- a/pages/index.vue
+++ b/pages/index.vue
@@ -361,19 +361,12 @@ onMounted(async () => {
     }
   });
 
-  layoutSettings.onHomePageEnter();
-
   await boardsStore.init();
   await settingsStore.loadBoardSortingOptions();
 
   loading.value = false;
 });
 
-onBeforeUnmount(() => {
-  // show back arrow on sidebar for any other menu except home page
-  layoutSettings.onHomePageLeave();
-});
-
 const getSortedBoards = (boards: Board[], sortingOption: string, reverseSort: boolean) => {
   // TODO: add createdAt for boards that don't have the property yet
   const sortMethod = getSortingFunctionFromString<Board>(sortingOption);
````

Patch `pages/kanban/[id].vue`:

````diff
--- a/pages/kanban/[id].vue
+++ b/pages/kanban/[id].vue
@@ -98,7 +98,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
     <div class="bg-custom pointer-events-none absolute inset-0" :style="cssVars" />
 
-    <div class="absolute top-4 z-50 ml-8 w-[calc(100vw-112px)]">
+    <div class="absolute top-4 z-50 ml-8 w-[calc(100%-4rem)]">
       <h1
         v-if="!boardTitleEditing"
         class="mb-1 max-h-12 w-full overflow-hidden break-words rounded-md bg-transparent py-1 pr-8 text-4xl font-bold"
````

- [ ] **Step 6: Run everything in both browsers**

Run: `pnpm test && pnpm test:e2e`
Expected: 37 unit tests and 26 browser tests pass (13 each in Chromium and WebKit).

- [ ] **Step 7: Commit**

```bash
git add components/PinnedBar.vue components/PinnedItem.vue components/Sidebar.vue components/SidebarItem.vue i18n/locales/en.json layouts/default.vue pages/import.vue pages/index.vue 'pages/kanban/[id].vue' stores/boards.spec.ts stores/boards.ts stores/layout.ts stores/settings.ts test/e2e/sidebar.spec.ts types/json-schemas.ts
git commit -m "feat(ui): replace the icon rail with a labelled sidebar"
```

---

### Task 6: Final checks

**Files:** none, unless a check finds a problem.

- [ ] **Step 1: Lint and build**

Run: `pnpm exec eslint . ; pnpm generate`
Expected: 5 lint errors, all in code this plan does not touch (`Column.vue` twice, `useContextMenuClasses.ts`, `settings.vue`, and one `any`). The build ends with "You can now deploy".

- [ ] **Step 2: Look at the screens**

Take screenshots of Home, a board, the card editor, New board and Settings in light, dark and Catppuccin, at 1400×800 and 800×600. Check for text that is hard to read, clipped text and anything under the sidebar.

- [ ] **Step 3: Check the real app (needs Rust)**

Back up your boards first: open Import and export in your current Kanri and export everything. Then run `pnpm tauri dev` and check that your boards appear, a new board survives a restart, the sidebar stays collapsed after a restart, and a background image from disk still shows.

## Known and left alone

- The calendar library logs errors when you pick a due date (`dayIndex`, `Maximum call stack`). The original app does the same and the date is saved. The date test ignores only these two messages. If you set the time within a moment of picking the day, the library can drop the time; this also happens in the original app.
- The old sidebar's text in other languages may differ from the new English labels, for example "Import and export".
