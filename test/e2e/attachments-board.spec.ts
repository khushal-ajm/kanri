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

import type { Page } from "@playwright/test";
import { appDataDir, expect, sampleData, savedData, test } from "./fixtures";

const id = (letter: string) => letter.repeat(24);
const stored = (letter: string, name: string) => `${appDataDir}/attachments/files/${id(letter)}/${name}`;

/** A picture that looks enough like a screenshot to judge how a cover sits on a card. */
const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400">
<rect width="640" height="400" fill="#4f7cac"/><rect width="640" height="48" fill="#22303f"/>
<rect x="24" y="76" width="180" height="300" rx="10" fill="#c0d6df"/><rect x="228" y="76" width="388" height="140" rx="10" fill="#f4d35e"/>
</svg>`;

const file = (letter: string, name: string, extra: object = {}) => ({
  id: `a-${letter}`, kind: "file", name, fileId: id(letter), fileName: name, size: picture.length,
  addedBy: "user", createdAt: "2026-12-11T09:00:00.000Z", ...extra,
});

type SavedCard = Record<string, unknown>;
/** The sample boards with `extra` on the first cards of the first column, then of the second. */
const withCards = (...extra: object[]) => {
  const data = sampleData();
  const [launch] = data.boards as { columns: { cards: SavedCard[] }[] }[];
  const cards = launch!.columns.flatMap((column) => column.cards);
  extra.forEach((fields, i) => Object.assign(cards[i]!, fields));
  return data;
};

const covered = { attachments: [file("s", "shot.svg"), file("l", "run.log")], coverId: "a-s" };
const files = { [stored("s", "shot.svg")]: picture, [stored("l", "run.log")]: "all passed" };

/** The stub's addresses for stored files are their paths, so the test serves the pictures. */
const servePictures = (page: Page, body = picture) =>
  page.route("**/attachments/files/**", (route) => route.fulfill({ contentType: "image/svg+xml", body }));

const card = (page: Page, name = "Write pricing page copy") => page.getByRole("group", { name, exact: true });
/** The card first, as the board can be slow to appear, then its picture. */
const loaded = async (page: Page, name?: string) => {
  await expect(card(page, name)).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => card(page, name).locator(".card-cover").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
};

/** How far the cover is from each edge of its card. */
const edges = (page: Page, name?: string) =>
  card(page, name).evaluate((element) => {
    const outer = element.getBoundingClientRect();
    const inner = element.querySelector(".card-cover")!.getBoundingClientRect();
    const round = (n: number) => Math.round(Math.abs(n) * 2) / 2;
    return { left: round(inner.left - outer.left), right: round(outer.right - inner.right), top: round(inner.top - outer.top) };
  });
const flush = { left: 0, right: 0, top: 0 };

const consoleErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  return errors;
};

test.beforeEach(({ page }) => servePictures(page));

test.describe("a card with attachments", () => {
  test.use({
    saved: withCards(covered, { attachments: [file("l", "run.log")] }, { ...covered, color: "bg-red-600" }),
    files,
  });

  test("shows how many it has, and a cover only when one is chosen", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(card(page).getByRole("img", { name: "2 attachments" })).toHaveText("2");
    await loaded(page);
    await expect(card(page, "Explore offline sync").getByRole("img", { name: "1 attachment", exact: true })).toBeVisible();
    await expect(card(page, "Explore offline sync").locator(".card-cover")).toHaveCount(0);
  });

  for (const columnZoomLevel of [-1, 0, 2]) {
    test.describe(`at zoom level ${columnZoomLevel}`, () => {
      test.use({ saved: { ...withCards(covered, {}, { ...covered, color: "bg-red-600" }), columnZoomLevel } });

      test("the cover reaches the card's edges, with its rounded top", async ({ page }) => {
        await page.goto("/kanban/launch");
        for (const name of ["Write pricing page copy", "Fix import crash"]) {
          await loaded(page, name);
          expect(await edges(page, name)).toEqual(flush);
          await expect(card(page, name).locator(".card-cover")).toHaveCSS("border-top-left-radius", "10px");
          await expect(card(page, name).locator(".card-cover")).toHaveCSS("border-top-right-radius", "10px");
          await expect(card(page, name).locator(".card-cover")).toHaveCSS("border-bottom-left-radius", "0px");
        }
      });
    });
  }

  test("dragging the cover moves the card, not the picture", async ({ page }) => {
    await page.goto("/kanban/launch");
    await loaded(page);
    await expect(card(page).locator(".card-cover")).toHaveAttribute("draggable", "false");
    const from = (await card(page).locator(".card-cover").boundingBox())!;
    const to = (await card(page, "Fix import crash").boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 });
    await page.waitForTimeout(300);
    await page.mouse.up();
    await expect.poll(async () => {
      const [launch] = (await savedData(page)).boards as { columns: { cards: { id: string }[] }[] }[];
      return launch!.columns[1]!.cards.map((c) => c.id);
    }).toContain("c1");
    await loaded(page);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("an error from a picture the cover no longer shows", () => {
  test.use({ saved: withCards(covered), files });

  test("leaves the cover alone", async ({ page }) => {
    await page.goto("/kanban/launch");
    await loaded(page);
    const cover = card(page).locator(".card-cover");
    await cover.evaluate((img) => {
      img.setAttribute("src", "/attachments/files/earlier/picture.svg");
      img.dispatchEvent(new Event("error"));
    });
    await page.waitForTimeout(200);
    await expect(cover).toHaveCount(1);
  });
});

test.describe("a cover whose file is gone", () => {
  test.use({ saved: withCards(covered), files: { [stored("l", "run.log")]: "all passed" } });

  test("shows nothing", async ({ page }) => {
    const errors = consoleErrors(page);
    const requests: string[] = [];
    page.on("request", (request) => request.url().includes("/attachments/files/") && requests.push(request.url()));
    await page.goto("/kanban/launch");
    await expect(card(page).getByRole("img", { name: "2 attachments" })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(card(page).locator(".card-cover")).toHaveCount(0);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe("a cover that can't be read as a picture", () => {
  test.use({ saved: withCards(covered), files });

  test("shows nothing", async ({ page }) => {
    const errors = consoleErrors(page);
    await servePictures(page, "not a picture");
    await page.goto("/kanban/launch");
    await expect(card(page).getByRole("img", { name: "2 attachments" })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(card(page).locator(".card-cover")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe("a cover that can't be looked for", () => {
  test.use({ saved: withCards(covered), files, failing: ["plugin:fs|exists"] });

  test("shows nothing", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(card(page).getByRole("img", { name: "2 attachments" })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(card(page).locator(".card-cover")).toHaveCount(0);
  });
});

test.describe("changing the cover", () => {
  test.use({ saved: withCards({ attachments: [file("s", "shot.svg"), file("t", "other.svg")] }), files: { ...files, [stored("t", "other.svg")]: picture } });

  const choose = async (page: Page, name: string, action: string) => {
    await card(page).getByText("Write pricing page copy").click();
    const section = page.getByRole("region", { name: "Attachments" });
    await section.getByRole("button", { name: `More actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: action, exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };

  test("shows at once when it is set, swapped, removed or its file is deleted", async ({ page }) => {
    await page.goto("/kanban/launch");
    const cover = card(page).locator(".card-cover");
    await expect(cover).toHaveCount(0);
    await choose(page, "shot.svg", "Use as card cover");
    await expect(cover).toHaveAttribute("src", new RegExp(`${id("s")}/shot\\.svg$`));
    await choose(page, "other.svg", "Use as card cover");
    await expect(cover).toHaveAttribute("src", new RegExp(`${id("t")}/other\\.svg$`));
    await choose(page, "other.svg", "Remove cover");
    await expect(cover).toHaveCount(0);
    await choose(page, "shot.svg", "Use as card cover");
    await expect(cover).toHaveCount(1);
    await choose(page, "shot.svg", "Remove");
    await expect(cover).toHaveCount(0);
    await expect(card(page).getByRole("img", { name: "1 attachment", exact: true })).toBeVisible();
  });
});

test.describe("locating the cover's missing file", () => {
  test.use({ saved: withCards(covered), files: { [stored("l", "run.log")]: "all passed", "/tmp/again.svg": picture }, picks: ["/tmp/again.svg"] });

  test("shows the new file as the cover at once", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(card(page).getByRole("img", { name: "2 attachments" })).toBeVisible();
    await expect(card(page).locator(".card-cover")).toHaveCount(0);
    await card(page).getByText("Write pricing page copy").click();
    await page.getByRole("region", { name: "Attachments" }).getByRole("button", { name: "Locate" }).click();
    await expect(card(page).locator(".card-cover")).toHaveAttribute("src", /again\.svg$/);
  });
});

test.describe("a board with 200 covers", () => {
  // Each card with its own file, so that every picture that loads is a request of its own
  const fileId = (i: number) => String(i).padStart(24, "f");
  const many = () => {
    const data = sampleData();
    const [launch] = data.boards as { columns: { cards: SavedCard[] }[] }[];
    launch!.columns[0]!.cards = Array.from({ length: 200 }, (_, i) => ({
      id: `m${i}`, name: `Card ${i}`, coverId: "a-s", attachments: [file("s", "shot.svg", { fileId: fileId(i) })],
    }));
    return data;
  };
  test.use({
    saved: many(),
    files: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`${appDataDir}/attachments/files/${fileId(i)}/shot.svg`, picture])),
  });

  test("loads only the pictures near the view, and looks for each file once", async ({ page }) => {
    await page.addInitScript(() => {
      const target = window as unknown as { __TAURI_INTERNALS__: { invoke: (...args: unknown[]) => unknown }; lookups: string[] };
      const { invoke } = target.__TAURI_INTERNALS__;
      target.lookups = [];
      target.__TAURI_INTERNALS__.invoke = (command, args, ...rest) => {
        if (command === "plugin:fs|exists") target.lookups.push((args as { path: string }).path);
        return invoke(command, args, ...rest);
      };
    });
    const lookups = () =>
      page.evaluate(() => (window as unknown as { lookups: string[] }).lookups.filter((path) => path.endsWith("shot.svg")).length);
    const requested = new Set<string>();
    page.on("request", (request) => request.url().includes("/attachments/files/") && requested.add(request.url()));
    await page.goto("/kanban/launch");
    await expect(page.locator(".card-cover")).toHaveCount(200, { timeout: 15_000 });
    await loaded(page, "Card 0");
    await page.waitForTimeout(1000);
    expect(requested.size).toBeGreaterThan(0);
    expect(requested.size).toBeLessThan(60);
    expect(await lookups()).toBe(200);

    const first = card(page, "Card 0");
    await first.hover();
    await first.getByRole("button", { name: "Rename card" }).click();
    await page.getByRole("textbox", { name: "Rename card" }).fill("Renamed");
    await page.keyboard.press("Enter");
    await expect(card(page, "Renamed")).toBeVisible();
    await page.waitForTimeout(400);
    expect(await lookups()).toBe(200);
  });
});

// Kept for the eye: compare these with .scratch/card-attachments/mockups/a-section.html
for (const activeTheme of ["light", "dark"]) {
  test.describe(`screenshots in the ${activeTheme} theme`, () => {
    test.use({
      saved: { ...withCards(covered, { attachments: [file("l", "run.log")] }, { ...covered, color: "bg-red-600" }), activeTheme },
      files,
    });

    test("cards with and without a cover", async ({ page, browserName }) => {
      const folder = process.env.SHOTS_DIR;
      test.skip(!folder, "set SHOTS_DIR to save screenshots");
      await page.goto("/kanban/launch");
      await loaded(page);
      await loaded(page, "Fix import crash");
      await page.screenshot({ path: `${folder}/board-${activeTheme}-${browserName}.png`, clip: { x: 0, y: 0, width: 900, height: 640 } });
      await card(page).hover();
      await page.screenshot({ path: `${folder}/hover-${activeTheme}-${browserName}.png`, clip: { x: 0, y: 0, width: 900, height: 640 } });
    });
  });
}
