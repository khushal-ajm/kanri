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

// Export and import of boards with attached files.

import type { Page } from "@playwright/test";
import {
  acceptDialogs, appDataDir, dialogMessages, expect, madeFolders, pickNext, sampleData, savedData, storedFiles, test, untilReloaded, writtenFiles,
} from "./fixtures";

const id = (letter: string) => letter.repeat(24);
const stored = (letter: string, name: string) => `${appDataDir}/attachments/files/${id(letter)}/${name}`;
const contents = { s: "<svg/>", l: "all passed" };

const file = (letter: "s" | "l", name: string, extra: object = {}) => ({
  id: `a-${letter}`, kind: "file", name, fileId: id(letter), fileName: name, size: contents[letter].length,
  addedBy: "user", createdAt: "2026-12-11T09:00:00.000Z", ...extra,
});
const link = { id: "a-p", kind: "link", name: "Plan", url: "https://example.com", commentId: "m1", addedBy: "user", createdAt: "2026-12-11T09:00:00.000Z" };

type Attachment = { id: string; name: string; fileId?: string; fileName?: string; commentId?: string; kind: string; url?: string };
type Card = { name: string; attachments?: Attachment[]; coverId?: string };
type Board = { id: string; title: string; columns: { cards: Card[] }[] };

const cardFields = () => ({
  comments: [{ id: "m1", author: "user", text: "Here is the log", createdAt: "2026-12-11T09:00:00.000Z" }],
  attachments: [file("s", "shot.svg"), file("l", "run.log", { commentId: "m1" }), { ...link }],
  coverId: "a-s",
});

/** The sample data with files on the first card, and the first file shared by the second. */
const dataWithFiles = () => {
  const data = sampleData();
  const [first, second] = (data.boards as { columns: { cards: object[] }[] }[])[0]!.columns[0]!.cards;
  Object.assign(first!, cardFields());
  Object.assign(second!, { attachments: [file("s", "shot.svg", { id: "a-s2" })] });
  return data;
};
const files = { [stored("s", "shot.svg")]: contents.s, [stored("l", "run.log")]: contents.l };

/** A folder as Kanri exports one board into it. */
const exportFolder = (folder: string, data: object, letters: ("s" | "l")[] = ["s", "l"]) => ({
  [`${folder}/data.json`]: JSON.stringify(data),
  ...Object.fromEntries(letters.map((letter) => {
    const name = letter === "s" ? "shot.svg" : "run.log";
    return [`${folder}/attachments/${id(letter)}/${name}`, contents[letter]];
  })),
});
const oneBoard = {
  id: "imported", title: "Imported", createdAt: "2026-10-01T09:00:00.000Z", lastEdited: "2026-10-02T09:00:00.000Z",
  columns: [{ id: "todo", title: "Todo", cards: [{ id: "c", name: "Card", ...cardFields() }] }],
};

const boards = async (page: Page) => (await savedData(page)).boards as Board[];
const firstCard = (board: Board) => board.columns[0]!.cards[0]!;
const fileIds = (card: Card) => card.attachments!.flatMap((a) => a.fileId ?? []);
const exportName = (kind: string) => `${new Date().toISOString().slice(0, 10)}_kanri_${kind}`;
const said = (page: Page, text: string) => expect.poll(() => dialogMessages(page)).toContainEqual(expect.stringContaining(text));

const open = async (page: Page) => {
  await page.goto("/import");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Reading List" }).first()).toBeVisible();
  await acceptDialogs(page);
};
const folderButton = (page: Page, mode: "add" | "replace") =>
  page.getByRole("button", { name: "Kanri folder with attachments" }).nth(mode === "add" ? 0 : 1);
/** Runs an import to the reload that ends it. */
const importFolder = async (page: Page, mode: "add" | "replace") => {
  await untilReloaded(page, () => folderButton(page, mode).click());
  await expect(page.getByRole("navigation")).toBeVisible();
};

type Invoke = (command: string, args: Record<string, unknown>, ...rest: unknown[]) => Promise<unknown>;
/** Holds every copy until the returned function is called. */
const holdCopies = async (page: Page) => {
  await page.evaluate(() => {
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__;
    const { invoke } = internals;
    const released = new Promise((resolve) => Object.assign(window, { releaseHeld: resolve }));
    internals.invoke = async (command, args, ...rest) => {
      if (command === "plugin:fs|copy_file") await released;
      return invoke(command, args, ...rest);
    };
  });
  return () => page.evaluate(() => (window as unknown as { releaseHeld: () => void }).releaseHeld());
};
/** Makes a command fail when the text of its arguments includes `matching`. */
const fail = (page: Page, command: string, matching: string, error: string) =>
  page.evaluate(([command, matching, error]) => {
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__;
    const { invoke } = internals;
    internals.invoke = async (name, args, ...rest) => {
      if (name === command && JSON.stringify(args).includes(matching!)) throw new Error(error);
      return invoke(name, args, ...rest);
    };
  }, [command, matching, error]);

test.describe("exporting with files", () => {
  test.use({ saved: dataWithFiles(), files });

  test("everything comes back from the folder under new file IDs", async ({ page }) => {
    await open(page);
    await pickNext(page, ["/tmp/out"]);
    await page.getByRole("button", { name: "Export all data" }).click();
    await said(page, "Successfully exported your data.");
    // Two files, though three attachments use them
    await said(page, "2 attached files");
    expect(await madeFolders(page)).toContain(`/tmp/out/${exportName("data_export")}`);

    const folder = `/tmp/out/${exportName("data_export")}`;
    const written = await writtenFiles(page);
    expect(Object.keys(written).sort()).toEqual([
      `${folder}/attachments/${id("l")}/run.log`, `${folder}/attachments/${id("s")}/shot.svg`, `${folder}/data.json`,
    ]);

    await pickNext(page, [folder]);
    await importFolder(page, "replace");
    await said(page, "Successfully imported your data.");

    const [launch] = await boards(page);
    const [one, two] = launch!.columns[0]!.cards;
    expect(one!.attachments!.map((a) => [a.name, a.fileName, a.commentId, a.url])).toEqual([
      ["shot.svg", "shot.svg", undefined, undefined], ["run.log", "run.log", "m1", undefined], ["Plan", undefined, "m1", "https://example.com"],
    ]);
    expect(one!.coverId).toBe("a-s");
    const [shot, log] = fileIds(one!);
    expect([shot, log]).not.toContain(id("s"));
    expect([shot, log]).not.toContain(id("l"));
    expect(fileIds(two!)).toEqual([shot]);
    const copies = await storedFiles(page);
    expect(copies[`files/${shot}/shot.svg`]).toBe(contents.s);
    expect(copies[`files/${log}/run.log`]).toBe(contents.l);
  });

  test("one board goes into a folder and comes back as a duplicate with its own files", async ({ page }) => {
    await open(page);
    await pickNext(page, ["/tmp/out"]);
    await page.getByRole("button", { name: "Choose a board" }).click();
    await page.getByRole("menuitem", { name: "Product Launch" }).click();
    await said(page, "Successfully exported the board.");

    await pickNext(page, [`/tmp/out/${exportName("board_export_launch")}`]);
    await importFolder(page, "add");

    const all = await boards(page);
    expect(all).toHaveLength(4);
    expect(all[3]!.title).not.toBe("Product Launch");
    expect(fileIds(firstCard(all[0]!))).toEqual([id("s"), id("l")]);
    expect(fileIds(firstCard(all[3]!))).not.toContain(id("s"));
    const copies = await storedFiles(page);
    expect(copies[`files/${fileIds(firstCard(all[3]!))[1]}/run.log`]).toBe(contents.l);
  });

  test("the buttons wait while files are copied out", async ({ page }) => {
    await open(page);
    await pickNext(page, ["/tmp/out"]);
    const release = await holdCopies(page);
    await page.getByRole("button", { name: "Export all data" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Copying files…");
    await expect(page.getByRole("button", { name: "Export all data" })).toBeDisabled();
    await expect(folderButton(page, "add")).toBeDisabled();
    await release();
    await said(page, "Successfully exported your data.");
    await expect(page.getByRole("button", { name: "Export all data" })).toBeEnabled();
    await expect(page.getByRole("main").getByRole("status")).toHaveCount(0);
  });

  test("a failed export says so and leaves no folder", async ({ page }) => {
    await open(page);
    await pickNext(page, ["/tmp/out"]);
    await fail(page, "plugin:fs|copy_file", "run.log", "No space left on device (os error 28)");
    await page.getByRole("button", { name: "Export all data" }).click();
    await said(page, "The export did not finish.");
    await expect(page.getByRole("button", { name: "Export all data" })).toBeEnabled();
    expect(await writtenFiles(page)).toEqual({});
    expect((await madeFolders(page)).filter((folder) => folder.startsWith("/tmp/out"))).toEqual([]);
  });

  for (const { from, path, start } of [
    {
      from: "the board page",
      path: "/kanban/launch",
      start: async (page: Page) => {
        await page.getByRole("button", { name: "Board options" }).click();
        await page.getByRole("menuitem", { name: "Export", exact: true }).click();
      },
    },
    {
      from: "the board list",
      path: "/",
      start: async (page: Page) => {
        await page.getByRole("button", { name: /Product Launch/ }).and(page.locator("[aria-haspopup]")).first().click();
        await page.getByRole("menuitem", { name: "Export", exact: true }).click();
      },
    },
  ]) {
    test(`${from} exports a board with its files`, async ({ page }) => {
      await page.goto(path);
      await acceptDialogs(page);
      await pickNext(page, ["/tmp/out"]);
      await start(page);
      await said(page, "2 attached files");
      const name = `${new Date().toISOString().slice(0, 10)}_kanri_board_launch_export`;
      await expect.poll(async () => Object.keys(await writtenFiles(page)).sort()).toEqual([
        `/tmp/out/${name}/attachments/${id("l")}/run.log`, `/tmp/out/${name}/attachments/${id("s")}/shot.svg`, `/tmp/out/${name}/data.json`,
      ]);
    });
  }
});

test.describe("exporting when a file is missing", () => {
  test.use({ saved: dataWithFiles(), files: { [stored("s", "shot.svg")]: contents.s } });

  test("names it and exports the rest", async ({ page }) => {
    await open(page);
    await pickNext(page, ["/tmp/out"]);
    await page.getByRole("button", { name: "Export all data" }).click();
    await said(page, "Some files were missing and are not included: run.log");
    const folder = `/tmp/out/${exportName("data_export")}`;
    expect(Object.keys(await writtenFiles(page)).sort()).toEqual([`${folder}/attachments/${id("s")}/shot.svg`, `${folder}/data.json`]);
  });
});

test.describe("importing the same folder twice", () => {
  test.use({ files: exportFolder("/tmp/in", oneBoard), picks: ["/tmp/in"] });

  test("gives two boards with their own copies", async ({ page }) => {
    await open(page);
    await importFolder(page, "add");
    await importFolder(page, "add");

    const imported = (await boards(page)).slice(3);
    expect(imported).toHaveLength(2);
    expect(imported[0]!.id).not.toBe(imported[1]!.id);
    const [first, second] = imported.map((board) => fileIds(firstCard(board)));
    expect(new Set([...first!, ...second!, id("s"), id("l")]).size).toBe(6);
    const copies = await storedFiles(page);
    for (const [shot, log] of [first!, second!]) {
      expect(copies[`files/${shot}/shot.svg`]).toBe(contents.s);
      expect(copies[`files/${log}/run.log`]).toBe(contents.l);
    }
    for (const board of imported) expect(firstCard(board).coverId).toBe("a-s");
  });
});

test.describe("importing a folder with a file missing", () => {
  test.use({ files: exportFolder("/tmp/in", oneBoard, ["s"]), picks: ["/tmp/in"] });

  test("names it and imports the rest", async ({ page }) => {
    await open(page);
    await importFolder(page, "add");
    await said(page, "Some files were not in the folder: run.log");

    const card = firstCard((await boards(page))[3]!);
    expect(card.attachments!.map((a) => a.name)).toEqual(["shot.svg", "run.log", "Plan"]);
    const [shot, log] = fileIds(card);
    expect(log).toBe(id("l"));
    expect(Object.entries(await storedFiles(page))).toEqual([[`files/${shot}/shot.svg`, contents.s]]);
  });
});

test.describe("when an import fails", () => {
  const data = () => ({ ...sampleData(), activeTheme: "light", columnZoomLevel: 2, boards: [oneBoard] });
  test.use({ files: exportFolder("/tmp/in", data()), picks: ["/tmp/in"] });

  const expectNothingChanged = async (page: Page) => {
    await page.waitForTimeout(400); // autosave waits 100ms
    const saved = await savedData(page);
    expect(saved.boards).toEqual(sampleData().boards);
    expect(saved.pins).toEqual(sampleData().pins);
    expect(saved.activeTheme).toBeUndefined();
    expect(saved.columnZoomLevel).toBeUndefined();
    await expect.poll(() => storedFiles(page)).toEqual({});
    await expect(page).toHaveURL(/\/import$/);
    await expect(folderButton(page, "replace")).toBeEnabled();
  };

  test("while copying, nothing changes and no copy is left", async ({ page }) => {
    await open(page);
    await fail(page, "plugin:fs|copy_file", "run.log", "No space left on device (os error 28)");
    await folderButton(page, "replace").click();
    await said(page, "Nothing was imported: there isn't enough disk space");
    await expectNothingChanged(page);
  });

  test("while saving, the boards stay as they were and the copies are thrown away", async ({ page }) => {
    await open(page);
    // Only the save that holds the import fails
    await fail(page, "plugin:store|set", "\"Imported\"", "No space left on device (os error 28)");
    await folderButton(page, "replace").click();
    await said(page, "Kanri couldn't save the import.");
    await expectNothingChanged(page);
    await expect(page.getByRole("navigation").getByRole("link", { name: "Imported" })).toHaveCount(0);
    await expect(page.getByRole("navigation").getByRole("link", { name: "Product Launch" }).first()).toBeVisible();
  });

  test("the buttons wait and I can't leave the page until it is over", async ({ page }) => {
    await open(page);
    const release = await holdCopies(page);
    await folderButton(page, "replace").click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Copying files…");
    for (const button of await page.getByRole("main").getByRole("button").all()) await expect(button).toBeDisabled();

    await page.getByRole("navigation").getByRole("link", { name: "Home", exact: true }).click();
    await said(page, "An import is still running.");
    await expect(page).toHaveURL(/\/import$/);

    await untilReloaded(page, release);
    expect((await boards(page)).map((board) => board.title)).toEqual(["Imported"]);
  });
});

test.describe("importing from Trello", () => {
  const trello = {
    name: "From Trello", checklists: [], labels: [], lists: [{ closed: false, id: "l", name: "Todo" }],
    cards: [{
      labels: [], due: null, closed: false, desc: "", id: "t", idChecklists: [], idList: "l", name: "Card",
      attachments: [
        { name: "mockup.png", url: "https://trello.com/1/cards/t/attachments/1/download/mockup.png", date: "2026-10-01T09:00:00.000Z", isUpload: true },
        { name: "", url: "https://example.com/spec", date: "2026-10-02T09:00:00.000Z", isUpload: false },
        { name: "Script", url: "javascript:alert(1)", date: "2026-10-03T09:00:00.000Z" },
      ],
    }],
  };
  test.use({ files: { "/tmp/trello.json": JSON.stringify(trello) }, picks: ["/tmp/trello.json"] });

  test("turns attachments into links", async ({ page }) => {
    await open(page);
    await untilReloaded(page, () => page.getByRole("button", { name: /trello/i }).click());
    await expect.poll(async () => (await boards(page)).find((board) => board.title === "From Trello") !== undefined).toBe(true);
    const card = firstCard((await boards(page)).find((board) => board.title === "From Trello")!);
    expect(card.attachments!.map((a) => [a.kind, a.name, a.url])).toEqual([
      ["link", "mockup.png", "https://trello.com/1/cards/t/attachments/1/download/mockup.png"],
      ["link", "https://example.com/spec", "https://example.com/spec"],
    ]);
    expect(await storedFiles(page)).toEqual({});
  });
});

test.describe("in Settings", () => {
  const data = () => {
    const saved = dataWithFiles();
    const [first, second] = (saved.boards as { columns: { cards: { attachments: { size?: number; fileId?: string }[] }[] }[] }[])[0]!.columns[0]!.cards;
    for (const attachment of [...first!.attachments, ...second!.attachments]) {
      if (attachment.fileId) attachment.size = attachment.fileId === id("s") ? 1_500_000 : 300_000;
    }
    return saved;
  };
  test.use({ saved: data(), files });

  test("shows the space the files use, counting a shared one once", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("main")).toContainText("Files attached to your cards use 1.8 MB.");
  });
});
