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

import type { Page } from "@playwright/test";
import { agentRequest, deliverEvent, expect, openedOutside, sampleData, savedData, storedFiles, test } from "./fixtures";

const pixel = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>';
type SavedAttachment = { name: string; commentId?: string; fileId?: string };
type SavedComment = { id: string; text: string };
const savedCard = async (page: Page) =>
  ((await savedData(page)).boards as { columns: { cards: { attachments?: SavedAttachment[]; coverId?: string; comments?: SavedComment[] }[] }[] }[])[0]!.columns[0]!.cards[0]!;

const openCard = async (page: Page) => {
  await page.goto("/kanban/launch");
  await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
  return page.getByRole("dialog", { name: "Edit card" });
};
const section = (page: Page) => page.getByRole("region", { name: "Attachments" });
const hoverFiles = async (page: Page, paths: string[], at: "card" | "comment", scale = 1) => {
  await deliverEvent(page, "tauri://drag-enter", { paths, position: { x: 1, y: 1 } });
  const zone = page.locator(`[data-drop-zone=${at}]`);
  await expect(zone).toBeVisible();
  const box = (await zone.boundingBox())!;
  const position = { x: (box.x + box.width / 2) * scale, y: (box.y + box.height / 2) * scale };
  await deliverEvent(page, "tauri://drag-over", { position });
  return position;
};
const drop = async (page: Page, paths: string[], at: "card" | "comment") => {
  const position = await hoverFiles(page, paths, at);
  await deliverEvent(page, "tauri://drag-drop", { paths, position });
};
/** Pastes into whatever has focus, as the system does. Returns whether the page took the paste over. */
const paste = (page: Page, { file, text }: { file?: string; text?: string }) =>
  page.evaluate(({ file, text }) => {
    const clipboardData = new DataTransfer();
    if (text) clipboardData.setData("text/plain", text);
    if (file) clipboardData.items.add(new File(["png"], file, { type: "image/png" }));
    const event = new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event.defaultPrevented;
  }, { file, text });
type Invoke = (command: string, args: { fromPath?: string }) => Promise<unknown>;
/** Holds a Tauri command, for one file or all, until the returned function is called. */
let holds = 0;
const hold = async (page: Page, command: string, file = "") => {
  const release = `release${++holds}`;
  await page.evaluate(([command, file, release]) => {
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__;
    const { invoke } = internals;
    const released = new Promise((resolve) => Object.assign(window, { [release!]: resolve }));
    internals.invoke = async (name, args, ...rest) => {
      if (name === command && (args.fromPath ?? "").endsWith(file!)) await released;
      return (invoke as (...all: unknown[]) => Promise<unknown>)(name, args, ...rest);
    };
  }, [command, file, release]);
  return () => page.evaluate((release) => (window as unknown as Record<string, () => void>)[release]!(), release);
};
/** Makes a Tauri command answer with a value, or fail with an error message. */
const answer = (page: Page, command: string, reply: { value?: unknown; error?: string }) =>
  page.evaluate(([command, reply]) => {
    const internals = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__;
    const { invoke } = internals;
    internals.invoke = async (name, ...rest) => {
      if (name !== command) return invoke(name, ...rest);
      if (reply.error) throw new Error(reply.error);
      return reply.value;
    };
  }, [command, reply] as const);
const toast = (page: Page) => page.getByRole("status");

test.use({ files: { "/tmp/shot.svg": pixel, "/tmp/run.log": "all passed", "/tmp/folder/inside.txt": "x" }, picks: ["/tmp/shot.svg", "/tmp/run.log"] });

test("I attach files with the button, and Kanri keeps its own copies", async ({ page }) => {
  await openCard(page);
  await expect(section(page)).toContainText("Drop files anywhere on this card");
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
  await expect.poll(async () => (await savedCard(page)).attachments?.map((a) => a.name)).toEqual(["shot.svg", "run.log"]);
  expect(Object.values(await storedFiles(page)).sort()).toEqual([pixel, "all passed"].sort());

  await page.reload();
  await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
});

test("I drop files on the card; folders are refused and the rest still attached", async ({ page }) => {
  await openCard(page);
  await drop(page, ["/tmp/run.log", "/tmp/folder"], "card");
  await expect(section(page).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("status")).toContainText("Folders can't be attached: folder");
});

test("I paste a screenshot wherever the focus is", async ({ page }) => {
  const editor = await openCard(page);
  await editor.focus();
  await paste(page, { file: "image.png" });
  await expect(section(page).getByRole("listitem")).toContainText(/Pasted image \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.png/);

  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await paste(page, { file: "image.png" });
  await expect(section(page).getByRole("listitem")).toHaveCount(2);

  const description = editor.getByRole("textbox", { name: "Description" });
  await description.click();
  await paste(page, { file: "image.png" });
  await expect(section(page).getByRole("listitem")).toHaveCount(3);
  await expect(description.locator("img:not(.ProseMirror-separator)")).toHaveCount(0);
});

test("text I paste into a field is left alone, even beside a picture of it", async ({ page }) => {
  const editor = await openCard(page);
  await editor.getByRole("textbox", { name: "Description" }).click();
  await paste(page, { text: "Copied words", file: "image.png" });
  await expect(editor.getByRole("textbox", { name: "Description" })).toContainText("Copied words");

  await editor.getByRole("textbox", { name: "Add a comment" }).click();
  expect(await paste(page, { text: "Copied words", file: "image.png" })).toBe(false);
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
});

test("nothing is pasted or dropped on a card I can't see", async ({ page }) => {
  await openCard(page);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await section(page).getByRole("button", { name: "run.log", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Preview of run.log" })).toContainText("all passed");
  await paste(page, { file: "image.png" });
  await deliverEvent(page, "tauri://drag-enter", { paths: ["/tmp/run.log"], position: { x: 700, y: 400 } });
  await deliverEvent(page, "tauri://drag-drop", { paths: ["/tmp/run.log"], position: { x: 700, y: 400 } });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
  await expect(page.locator("[data-drop-zone]")).toHaveCount(0);
});

test("files dropped while no card is open do nothing", async ({ page }) => {
  await page.goto("/kanban/launch");
  await expect(page.getByRole("group", { name: "Write pricing page copy" })).toBeVisible();
  const position = { x: 500, y: 300 };
  await deliverEvent(page, "tauri://drag-enter", { paths: ["/tmp/run.log"], position });
  await deliverEvent(page, "tauri://drag-over", { position });
  await expect(page.locator("[data-drop-zone]")).toHaveCount(0);
  await deliverEvent(page, "tauri://drag-drop", { paths: ["/tmp/run.log"], position });
  await page.waitForTimeout(300);
  expect(await storedFiles(page)).toEqual({});
  await expect(page).toHaveURL(/\/kanban\/launch$/);
});

test("the area under the pointer lights up while I drag files over the card", async ({ page }) => {
  await openCard(page);
  await hoverFiles(page, ["/tmp/run.log"], "comment");
  await expect(page.locator("[data-drop-zone=comment]")).toHaveClass(/is-over/);
  await hoverFiles(page, ["/tmp/run.log"], "card");
  await expect(page.locator("[data-drop-zone=card]")).toHaveClass(/is-over/);
  await deliverEvent(page, "tauri://drag-leave", null);
  await expect(page.locator("[data-drop-zone]")).toHaveCount(0);
});

test.describe("on a scaled Windows display", () => {
  test.use({ platform: "windows", deviceScaleFactor: 2 });

  test("the area under the pointer lights up too", async ({ page }) => {
    await openCard(page);
    await hoverFiles(page, ["/tmp/run.log"], "comment", 2);
    await expect(page.locator("[data-drop-zone=comment]")).toHaveClass(/is-over/);
  });
});

test("a slow copy shows a row that I can cancel, without a percentage when the size is unknown", async ({ page }) => {
  const editor = await openCard(page);
  const release = await hold(page, "plugin:fs|write_file");
  await editor.focus();
  await paste(page, { file: "drawing.png" });
  const row = section(page).getByRole("listitem");
  await expect(row).toContainText("drawing.png");
  await expect(row).toContainText("Copying");
  await expect(row).not.toContainText("%");
  await row.getByRole("button", { name: "Cancel" }).click();
  await release();
  await expect.poll(() => storedFiles(page)).toEqual({});
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
});

test("a copy goes on when I close the card, and is thrown away if the card is deleted", async ({ page }) => {
  const editor = await openCard(page);
  let release = await hold(page, "plugin:fs|copy_file");
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await release();
  await expect.poll(async () => (await savedCard(page)).attachments?.length).toBe(2);

  await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
  release = await hold(page, "plugin:fs|copy_file");
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await editor.getByRole("button", { name: "Delete", exact: true }).click();
  await release();
  await expect.poll(async () => Object.keys(await storedFiles(page)).length).toBe(2); // those of the first round
  await expect(page.getByRole("status")).not.toContainText("Attached");
});

test("a pasted file goes to the card I pasted it on, though I open another meanwhile", async ({ page }) => {
  const editor = await openCard(page);
  // Reading and writing the file both wait
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    const released = new Promise((resolve) => Object.assign(window, { releaseRead: resolve }));
    Blob.prototype.arrayBuffer = async function () {
      await released;
      return read.call(this);
    };
  });
  const release = await hold(page, "plugin:fs|write_file");
  await editor.focus();
  await paste(page, { file: "drawing.png" });
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await page.getByRole("group", { name: "Explore offline sync" }).getByText("Explore offline sync").click();
  await expect(editor).toBeVisible();
  await page.evaluate(() => (window as unknown as { releaseRead: () => void }).releaseRead());
  await release();
  await expect(toast(page)).toContainText("Attached drawing.png");
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
  await expect.poll(async () => (await savedCard(page)).attachments?.map((a) => a.name)).toEqual(["drawing.png"]);
});

test("files show as they finish, in the order I dropped them, with one message at the end", async ({ page }) => {
  await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file", "shot.svg");
  await drop(page, ["/tmp/shot.svg", "/tmp/run.log"], "card");
  await expect(section(page).getByRole("button", { name: "run.log", exact: true })).toBeVisible();
  await expect(section(page)).toContainText("Copying");
  await expect(toast(page)).toHaveText("");
  await release();
  await expect(toast(page)).toContainText("Attached 2 files");
  const names = section(page).getByRole("listitem").getByRole("button", { name: /^(shot\.svg|run\.log)$/ });
  await expect(names).toHaveText(["shot.svg", "run.log"]);
});

test("when the disk is full, a row and the message say so, and nothing is left behind", async ({ page }) => {
  await openCard(page);
  await answer(page, "plugin:fs|copy_file", { error: "failed: No space left on device (os error 28)" });
  await drop(page, ["/tmp/run.log"], "card");
  await expect(section(page).getByRole("alert")).toContainText("there isn't enough disk space");
  await expect(toast(page)).toContainText(/disk space.*run\.log/);
  expect(await storedFiles(page)).toEqual({});
  await section(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
});

test("a copy that fails after I closed the card is not silent, and comes before what worked", async ({ page }) => {
  const editor = await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file", "run.log");
  await drop(page, ["/tmp/run.log", "/tmp/gone.log", "/tmp/folder"], "card");
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await release();
  await expect(toast(page)).toContainText(/Folders can't be attached: folder.*no longer there.*gone\.log.*Attached run\.log/);
});

test("what I was typing survives attaching a file", async ({ page }) => {
  const editor = await openCard(page);
  await editor.getByRole("textbox", { name: "Add a comment" }).fill("Half a comment");
  await editor.getByRole("textbox", { name: "Description" }).click();
  await page.keyboard.type("Half a description");
  await paste(page, { file: "one.png" });
  await expect(section(page).getByRole("listitem")).toHaveCount(1);
  await page.keyboard.type(", and the rest");
  await editor.getByRole("textbox", { name: "Card name" }).fill("Half a title");
  await drop(page, ["/tmp/run.log"], "card");
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
  await page.keyboard.type(", and the rest");

  await expect(editor.getByRole("textbox", { name: "Card name" })).toHaveValue("Half a title, and the rest");
  await expect(editor.getByRole("textbox", { name: "Description" })).toHaveText("Half a description, and the rest");
  await expect(editor.getByRole("textbox", { name: "Add a comment" })).toHaveValue("Half a comment");
});

test("Undo brings a removed cover back", async ({ page }) => {
  await openCard(page);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  const choose = async (item: string) => {
    await section(page).getByRole("button", { name: "More actions for shot.svg" }).click();
    await page.getByRole("menuitem", { name: item, exact: true }).click();
  };
  await choose("Use as card cover");
  await expect.poll(async () => (await savedCard(page)).coverId).toBeTruthy();
  const { coverId } = await savedCard(page);
  await choose("Remove");
  await expect.poll(async () => (await savedCard(page)).coverId).toBeUndefined();
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await savedCard(page)).coverId).toBe(coverId);
});

test("I attach a link, and only a web address is taken", async ({ page }) => {
  await openCard(page);
  await section(page).getByRole("button", { name: "Attach a link" }).click();
  await page.getByRole("textbox", { name: "Address" }).fill("file:///etc/passwd");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("starts with http");
  await page.getByRole("textbox", { name: "Address" }).fill("https://example.com/plan");
  await page.getByRole("textbox", { name: "Name (optional)" }).fill("The plan");
  await page.keyboard.press("Enter");
  await expect(section(page).getByRole("listitem")).toContainText("The plan");
  await expect(section(page).getByRole("listitem")).toContainText("example.com");
});

test("I preview, and Esc closes one layer at a time", async ({ page }) => {
  const editor = await openCard(page);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await section(page).getByRole("button", { name: "run.log", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Preview of run.log" })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("dialog", { name: "Preview of shot.svg" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: /Preview/ })).toHaveCount(0);
  await expect(editor).toBeVisible();
});

test("I rename and remove an attachment, and undo", async ({ page }) => {
  await openCard(page);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await section(page).getByRole("button", { name: "More actions for run.log" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name of the attachment" }).fill("Test run.log");
  await page.keyboard.press("Enter");
  await section(page).getByRole("button", { name: "More actions for Test run.log" }).click();
  await page.getByRole("menuitem", { name: "Remove", exact: true }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(1);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
});

test.describe("with a file that is gone", () => {
  const attachment = { id: "a1", kind: "file", name: "Old.log", fileId: "m".repeat(24), fileName: "old.log", size: 3, addedBy: "user", createdAt: "2026-12-01T09:00:00.000Z" };
  const links = [1, 2, 3, 4].map((n) => ({ id: `l${n}`, kind: "link", name: `Link ${n}`, url: "https://example.com", addedBy: "user", createdAt: `2026-11-0${n}T09:00:00.000Z` }));
  test.use({
    saved: { boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 1, name: "Write pricing page copy", attachments: [attachment, ...links] }] }] }], pins: [], lastCardNumber: 1 },
    picks: ["/tmp/run.log"],
  });

  test("it stays, says so, and I can locate it", async ({ page }) => {
    await openCard(page);
    await expect(section(page)).toContainText("File is missing from Kanri's folder");
    await section(page).getByRole("button", { name: "Locate" }).click();
    await expect(section(page)).not.toContainText("missing");
    await expect(section(page).getByRole("button", { name: "Old.log", exact: true })).toBeVisible();
  });

  test("a new copy isn't kept if I remove the attachment meanwhile", async ({ page }) => {
    await openCard(page);
    const release = await hold(page, "plugin:fs|copy_file");
    await section(page).getByRole("button", { name: "Locate" }).click();
    await section(page).getByRole("button", { name: "Remove" }).click();
    await expect(toast(page)).toContainText("Removed Old.log");
    await release();
    await page.waitForTimeout(300); // for the copy to end
    expect(await storedFiles(page)).toEqual({});
  });

  test("I am told when the located file can't be copied", async ({ page }) => {
    await openCard(page);
    await answer(page, "plugin:fs|copy_file", { error: "failed: No space left on device (os error 28)" });
    await section(page).getByRole("button", { name: "Locate" }).click();
    await expect(toast(page)).toContainText(/disk space.*run\.log/);
  });

  test("focus goes from Locate to the file's name, unless I went elsewhere meanwhile", async ({ page }) => {
    const editor = await openCard(page);
    const name = section(page).getByRole("button", { name: "Old.log", exact: true });
    const locate = section(page).getByRole("button", { name: "Locate" });
    let release = await hold(page, "plugin:fs|copy_file");
    await locate.click();
    const box = editor.getByRole("textbox", { name: "Add a comment" });
    await box.click();
    await release();
    await expect(section(page)).not.toContainText("missing");
    await expect(box).toBeFocused();

    await page.evaluate(() => localStorage.removeItem("tauri-stub-written"));
    await page.reload();
    await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click();
    release = await hold(page, "plugin:fs|copy_file");
    await locate.focus();
    await page.keyboard.press("Enter");
    await release();
    await expect(name).toBeFocused();
  });

  test("a Locate I cancelled doesn't move the focus later", async ({ page }) => {
    const editor = await openCard(page);
    await answer(page, "plugin:dialog|open", { value: null });
    await section(page).getByRole("button", { name: "Locate" }).click();
    await answer(page, "plugin:dialog|open", { value: "/tmp/run.log" });

    // Located from the list of all attachments instead, which I close during the copy
    const release = await hold(page, "plugin:fs|copy_file");
    await section(page).getByRole("button", { name: "Show all 5" }).click();
    const all = page.getByRole("dialog", { name: "All attachments" });
    await all.getByRole("button", { name: "Locate" }).click();
    await page.keyboard.press("Escape");
    await expect(all).toHaveCount(0);
    const box = editor.getByRole("textbox", { name: "Add a comment" });
    await box.click();
    await release();
    await expect(section(page)).not.toContainText("missing");
    await expect(box).toBeFocused();
  });
});

test.describe("with a script from an agent", () => {
  const fileId = "r".repeat(24);
  const attachment = { id: "a1", kind: "file", name: "rebuild.sh", fileId, fileName: "rebuild.sh", size: 9, addedBy: "agent", agentName: "claude-code", createdAt: "2026-12-01T09:00:00.000Z" };
  const path = `/Users/me/Library/Application Support/tech.trobonox.kanri/attachments/files/${fileId}/rebuild.sh`;
  test.use({
    saved: { boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 1, name: "Write pricing page copy", attachments: [attachment] }] }] }], pins: [], lastCardNumber: 1 },
    files: { [path]: "echo hi" },
  });

  test("opening it asks first", async ({ page }) => {
    await openCard(page);
    await section(page).getByRole("button", { name: "rebuild.sh", exact: true }).click();
    const preview = page.getByRole("dialog", { name: "Preview of rebuild.sh" });
    const question = page.getByRole("dialog", { name: "Open rebuild.sh?" });
    const openIt = () => preview.getByRole("button", { name: "Open in default app" }).click();

    await openIt();
    await expect(question).toContainText("Claude Code attached this file");
    await page.keyboard.press("Escape");
    await expect(question).toHaveCount(0);
    await expect(preview).toBeVisible();

    await openIt();
    await question.getByRole("button", { name: "Cancel" }).click();
    await expect(question).toHaveCount(0);
    expect(await openedOutside(page)).toEqual([]);

    await openIt();
    await question.getByRole("button", { name: "Open file" }).click();
    await expect.poll(() => openedOutside(page)).toEqual([path]);
    await expect(preview).toBeVisible();
  });

  test.describe("when no app opens it", () => {
    test.use({ failing: ["plugin:opener|open_path", "plugin:opener|reveal_item_in_dir"] });

    test("I am told", async ({ page }) => {
      await openCard(page);
      const choose = async (item: string) => {
        await section(page).getByRole("button", { name: "More actions for rebuild.sh" }).click();
        await page.getByRole("menuitem", { name: item }).click();
      };
      await choose("Show in folder");
      await expect(page.getByRole("status")).toContainText("rebuild.sh couldn't be shown");
      await choose("Open in default app");
      await page.getByRole("button", { name: "Open file" }).click();
      await expect(page.getByRole("status")).toContainText("rebuild.sh couldn't be opened");
    });
  });
});

test.describe("with a script from an agent that calls it a PDF", () => {
  const fileId = "r".repeat(24);
  const attachment = { id: "a1", kind: "file", name: "report.pdf", fileId, fileName: "report.command", size: 9, addedBy: "agent", agentName: "claude-code", createdAt: "2026-12-01T09:00:00.000Z" };
  test.use({
    saved: { boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 1, name: "Write pricing page copy", attachments: [attachment] }] }] }], pins: [], lastCardNumber: 1 },
    files: { [`/Users/me/Library/Application Support/tech.trobonox.kanri/attachments/files/${fileId}/report.command`]: "echo hi" },
  });

  test("the question names the real file", async ({ page }) => {
    await openCard(page);
    await section(page).getByRole("button", { name: "More actions for report.pdf" }).click();
    await page.getByRole("menuitem", { name: "Open in default app" }).click();
    await expect(page.getByRole("dialog", { name: "Open report.command?" })).toContainText("Claude Code attached this file");
  });
});

test("from all attachments, I attach a link, and focus returns to the card", async ({ page }) => {
  await openCard(page);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(4);
  await section(page).getByRole("button", { name: "Attach a file" }).click();
  await section(page).getByRole("button", { name: "Show all 6" }).focus();
  await page.keyboard.press("Enter");
  const all = page.getByRole("dialog", { name: "All attachments" });
  await expect(all.getByRole("listitem")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(all).toHaveCount(0);
  await expect(section(page).getByRole("button", { name: "Show all 6" })).toBeFocused();

  await page.keyboard.press("Enter");
  await all.getByRole("button", { name: "Attach a link" }).click();
  await expect(all).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Address" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(section(page).getByRole("button", { name: "Attach a link" })).toBeFocused();
  await expect(page.getByRole("dialog", { name: "Edit card" })).toBeVisible();
});

test.describe("with a file added in a comment", () => {
  const attachment = { id: "a1", kind: "link", name: "Plan", url: "https://example.com", commentId: "m1", addedBy: "user", createdAt: "2026-12-01T09:00:00.000Z" };
  const comments = [{ id: "m1", author: "user", text: "See this", createdAt: "2026-12-01T09:00:00.000Z" }];
  test.use({
    saved: { boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", number: 1, name: "Write pricing page copy", attachments: [attachment], comments }] }] }], pins: [], lastCardNumber: 1 },
  });

  test("going to its comment points it out for a moment, and clicking a comment doesn't", async ({ page }) => {
    await openCard(page);
    const comment = page.locator("#comment-m1");
    const ring = () => comment.evaluate((element) => getComputedStyle(element).boxShadow);
    await comment.click();
    await page.waitForTimeout(300);
    expect(await ring()).toBe("none");
    await section(page).getByRole("button", { name: /In comment/ }).click();
    await expect(comment).toBeFocused();
    await expect.poll(ring).not.toBe("none");
    await expect.poll(ring).toBe("none");
  });
});

test.describe("with agent access", () => {
  test.use({ saved: { ...sampleData(), agentAccessEnabled: true } });

  test("a link an agent attaches shows on the open card", async ({ page }) => {
    await openCard(page);
    const attachments = [{ url: "https://example.com/run/7", name: "Test run" }];
    await agentRequest(page, "kanri_add_attachment", { cardNumber: 1, attachments }, "claude-code");
    await expect(section(page).getByRole("listitem")).toContainText("Test run");
    await expect(section(page).getByRole("listitem")).toContainText("Claude Code");

    await section(page).getByRole("button", { name: "Test run", exact: true }).click();
    await expect.poll(() => openedOutside(page)).toEqual(["https://example.com/run/7"]);
  });
});

test("both files of a drop are attached when I delete the card and undo that meanwhile", async ({ page }) => {
  const editor = await openCard(page);
  const releaseSecond = await hold(page, "plugin:fs|copy_file", "run.log");
  // The first one waits too, until the card is gone
  const releaseFirst = await hold(page, "plugin:fs|copy_file", "shot.svg");
  await drop(page, ["/tmp/shot.svg", "/tmp/run.log"], "card");
  await editor.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("group", { name: "Write pricing page copy" })).toHaveCount(0);
  await releaseFirst();
  await expect.poll(async () => Object.keys(await storedFiles(page)).filter((path) => path.startsWith("files/"))).toHaveLength(1);
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("group", { name: "Write pricing page copy" })).toBeVisible();
  await releaseSecond();
  await expect.poll(async () => (await savedCard(page)).attachments?.map((a) => a.name).sort()).toEqual(["run.log", "shot.svg"]);
});

test("the message about a finished copy waits until Undo is gone", async ({ page }) => {
  await openCard(page);
  await drop(page, ["/tmp/shot.svg"], "card");
  await expect(toast(page)).toContainText("Attached shot.svg");
  const release = await hold(page, "plugin:fs|copy_file");
  await drop(page, ["/tmp/run.log"], "card");
  await section(page).getByRole("button", { name: "More actions for shot.svg" }).click();
  await page.getByRole("menuitem", { name: "Remove", exact: true }).click();
  await expect(toast(page)).toContainText("Removed shot.svg");
  await release();
  await expect(section(page).getByRole("button", { name: "run.log", exact: true })).toBeVisible();
  await expect(toast(page)).toContainText("Removed shot.svg");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(section(page).getByRole("button", { name: "shot.svg", exact: true })).toBeVisible();
  await expect(toast(page)).toContainText("Attached run.log");
});

/**
 * Files in comments
 */

const comments = (page: Page) => page.getByRole("region", { name: "Comments" });
const box = (page: Page) => comments(page).getByRole("textbox", { name: "Add a comment" });
const send = (page: Page) => comments(page).getByRole("button", { name: "Comment", exact: true });
const draft = (page: Page, name: string) => comments(page).getByRole("button", { name: `Remove ${name}` });
const question = (page: Page) => page.getByRole("dialog", { name: "Discard the comment?" });

test("I send a comment with files; they show under it and in the card's list", async ({ page }) => {
  await openCard(page);
  await comments(page).getByRole("button", { name: "Attach to this comment" }).click();
  await draft(page, "shot.svg").click();
  await expect(box(page)).toBeFocused();
  expect(await storedFiles(page)).toEqual({}); // nothing is stored until it is sent
  await send(page).click();

  const article = comments(page).getByRole("article");
  await expect(article.getByRole("button", { name: "run.log" })).toBeVisible();
  await expect(section(page).getByRole("listitem")).toContainText("In a comment");
  await expect.poll(async () => (await savedCard(page)).comments).toHaveLength(1);
  const card = await savedCard(page);
  expect(card.attachments).toMatchObject([{ name: "run.log", commentId: card.comments![0]!.id }]);

  await article.getByRole("button", { name: "run.log" }).click();
  await expect(page.getByRole("dialog", { name: "Preview of run.log" })).toContainText("all passed");
});

test("dropping on the comment area adds drafts, and closing asks first", async ({ page }) => {
  const editor = await openCard(page);
  await drop(page, ["/tmp/run.log"], "comment");
  await expect(draft(page, "run.log")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question(page)).toContainText("files that haven't been sent");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(draft(page, "run.log")).toBeVisible();
  await expect(box(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Discard", exact: true }).click();
  await expect(editor).toHaveCount(0);
  expect(await storedFiles(page)).toEqual({});

  // Text alone doesn't ask
  await openCard(page);
  await box(page).fill("Half a comment");
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
});

test("files pasted in the comment box become drafts, and text there is left alone", async ({ page }) => {
  await openCard(page);
  await box(page).fill("Look");
  await paste(page, { file: "drawing.png" });
  await expect(draft(page, "drawing.png")).toBeVisible();
  expect(await paste(page, { text: "Copied words", file: "image.png" })).toBe(false);
  await expect(comments(page).getByRole("button", { name: /^Remove/ })).toHaveCount(1);
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
  await box(page).press("ControlOrMeta+Enter");
  await expect(comments(page).getByRole("article")).toContainText("Look");
  await expect.poll(async () => (await savedCard(page)).attachments).toMatchObject([{ name: "drawing.png" }]);
});

test("a comment isn't sent when one of its files can't be copied", async ({ page }) => {
  await openCard(page);
  await box(page).fill("Evidence");
  await drop(page, ["/tmp/run.log", "/tmp/gone.log"], "comment");
  await send(page).click();
  await expect(comments(page).getByRole("alert")).toContainText(/gone\.log.*no longer there/);
  await expect(comments(page).getByRole("article")).toHaveCount(0);
  await expect(box(page)).toHaveValue("Evidence");
  expect(await storedFiles(page)).toEqual({});
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
  await expect(toast(page)).toHaveText("");

  await draft(page, "gone.log").click();
  await expect(comments(page).getByRole("alert")).toHaveCount(0);
  await send(page).click();
  await expect(comments(page).getByRole("article")).toContainText("Evidence");
  await expect(comments(page).getByRole("button", { name: /^Remove/ })).toHaveCount(0);
});

test("a comment being sent can't be changed, and still arrives when I close the card", async ({ page }) => {
  const editor = await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file");
  await box(page).fill("Evidence");
  await drop(page, ["/tmp/run.log"], "comment");
  await send(page).click();
  await expect(send(page)).toBeDisabled();
  await expect(send(page)).toHaveAttribute("aria-busy", "true");
  await expect(box(page)).toHaveAttribute("readonly");
  await expect(draft(page, "run.log")).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0); // without a question
  // Another card stays as it is
  await page.getByRole("group", { name: "Explore offline sync" }).getByText("Explore offline sync").click();
  await release();
  await expect.poll(async () => (await savedCard(page)).comments).toMatchObject([{ text: "Evidence" }]);
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
  await expect(comments(page).getByRole("article")).toHaveCount(0);
});

test("a file I add while a comment is being sent waits for the next one", async ({ page }) => {
  await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file");
  await drop(page, ["/tmp/run.log"], "comment");
  await send(page).click();
  await drop(page, ["/tmp/shot.svg"], "comment");
  await release();
  await expect(comments(page).getByRole("article").getByRole("button", { name: "run.log" })).toBeVisible();
  await expect(draft(page, "run.log")).toHaveCount(0);
  await expect(draft(page, "shot.svg")).toBeVisible();
});

test("I am told when a comment couldn't be added after I closed the card", async ({ page }) => {
  const editor = await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file");
  await box(page).fill("Evidence");
  await drop(page, ["/tmp/run.log", "/tmp/gone.log"], "comment");
  await send(page).click();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveCount(0);
  await release();
  await expect(toast(page)).toContainText(/comment wasn't added.*no longer there.*gone\.log/);
  await expect.poll(() => storedFiles(page)).toEqual({});
  expect((await savedCard(page)).comments ?? []).toEqual([]);
});

test("a comment's files are thrown away when its card is deleted meanwhile, and I am told after Undo", async ({ page }) => {
  const editor = await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file");
  await drop(page, ["/tmp/run.log"], "comment");
  await send(page).click();
  await editor.getByRole("button", { name: "Delete", exact: true }).click();
  await release();
  await page.waitForTimeout(300); // for the copy to end
  expect(await storedFiles(page)).toEqual({});
  await expect(toast(page)).toContainText("Deleted “Write pricing page copy”");
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("group", { name: "Write pricing page copy" })).toBeVisible();
  await expect(toast(page)).toContainText("comment wasn't added");
});

test.describe("with a second board", () => {
  const sample = sampleData() as { boards: object[] };
  const second = { id: "second", title: "Second", columns: [{ id: "x", title: "Elsewhere", cards: [] }] };
  test.use({ saved: { ...sample, boards: [sample.boards[0]!, second] } });

  /** Closes the card and moves it to the second board. */
  const moveToSecond = async (page: Page) => {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Edit card" })).toHaveCount(0);
    await page.getByRole("group", { name: "Write pricing page copy" }).getByText("Write pricing page copy").click({ button: "right" });
    await page.getByRole("menuitem", { name: "Move to" }).click();
    await page.getByRole("menuitem", { name: /Second/ }).click();
    await page.getByRole("menuitem", { name: "Elsewhere" }).click();
    await expect(page.getByRole("group", { name: "Write pricing page copy" })).toHaveCount(0);
  };
  const moved = async (page: Page) => {
    const boards = (await savedData(page)).boards as { id: string; columns: { cards: { attachments?: (SavedAttachment & { id: string })[]; coverId?: string; comments?: SavedComment[] }[] }[] }[];
    const card = boards.find(({ id }) => id === "second")!.columns[0]!.cards[0];
    return {
      files: card?.attachments?.map((a) => a.name).sort(),
      comments: card?.comments?.map((c) => c.text),
      cover: card?.attachments?.find((a) => a.id === card.coverId)?.name,
    };
  };

  test("files and comments reach a card I moved to another board while they were copied", async ({ page }) => {
    await openCard(page);
    const release = await hold(page, "plugin:fs|copy_file");
    await drop(page, ["/tmp/shot.svg"], "card");
    await box(page).fill("Evidence");
    await drop(page, ["/tmp/run.log"], "comment");
    await send(page).click();
    await moveToSecond(page);
    await release();
    await expect(toast(page)).toContainText("Attached shot.svg");
    await expect.poll(() => moved(page)).toEqual({ files: ["run.log", "shot.svg"], comments: ["Evidence"], cover: undefined });
  });

  for (const deleted of ["comment", "attachment"] as const) {
    test(`Undo brings a deleted ${deleted} back to a card I moved to another board meanwhile`, async ({ page }) => {
      await openCard(page);
      await box(page).fill("Evidence");
      await drop(page, ["/tmp/shot.svg"], "comment");
      await send(page).click();
      const choose = async (item: string) => {
        await section(page).getByRole("button", { name: "More actions for shot.svg" }).click();
        await page.getByRole("menuitem", { name: item, exact: true }).click();
      };
      await choose("Use as card cover");
      if (deleted === "attachment") await choose("Remove");
      else {
        await comments(page).getByRole("article").hover();
        await comments(page).getByRole("button", { name: "Delete comment" }).click();
      }
      await expect(section(page).getByRole("listitem")).toHaveCount(0);
      await moveToSecond(page);
      await expect.poll(async () => (await moved(page)).files).toEqual([]);

      await toast(page).getByRole("button", { name: "Undo" }).click();
      await expect.poll(() => moved(page)).toEqual({ files: ["shot.svg"], comments: ["Evidence"], cover: "shot.svg" });
    });
  }
});

test.describe("when another board has a card with the same number", () => {
  const sample = sampleData() as { boards: object[] };
  const other = { id: "other", title: "Other", columns: [{ id: "x", title: "Elsewhere", cards: [{ id: "o1", number: 1, name: "Another card" }] }] };
  test.use({ saved: { ...sample, boards: [sample.boards[0]!, other] } });

  test("I am still told that a comment wasn't added to a deleted card, and its files are thrown away", async ({ page }) => {
    const editor = await openCard(page);
    const release = await hold(page, "plugin:fs|copy_file");
    await drop(page, ["/tmp/run.log"], "comment");
    await send(page).click();
    await editor.getByRole("button", { name: "Delete", exact: true }).click();
    await release();
    await expect(toast(page)).toContainText("Deleted “Write pricing page copy”");
    await page.waitForTimeout(300); // for the copy to end
    await toast(page).getByRole("button", { name: "Undo" }).click();
    await expect(toast(page)).toContainText("comment wasn't added");
    expect(await storedFiles(page)).toEqual({});
  });
});

test("deleting a card asks first when a comment has files that haven't been sent", async ({ page }) => {
  const editor = await openCard(page);
  await drop(page, ["/tmp/run.log"], "comment");
  await editor.getByRole("button", { name: "Delete", exact: true }).click();
  await question(page).getByRole("button", { name: "Cancel" }).click();
  await expect(draft(page, "run.log")).toBeVisible();
  await editor.getByRole("button", { name: "Delete", exact: true }).click();
  await question(page).getByRole("button", { name: "Discard" }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Write pricing page copy" })).toHaveCount(0);
  await expect(toast(page)).toContainText("Deleted “Write pricing page copy”");
});

test("cancelling one file of a comment keeps it unsent, with its other files", async ({ page }) => {
  await openCard(page);
  const release = await hold(page, "plugin:fs|copy_file");
  await box(page).fill("Evidence");
  await drop(page, ["/tmp/run.log", "/tmp/shot.svg"], "comment");
  await send(page).click();
  await section(page).getByRole("listitem").filter({ hasText: "run.log" }).getByRole("button", { name: "Cancel" }).click();
  await release();
  await expect(draft(page, "run.log")).toHaveCount(0);
  await expect(draft(page, "shot.svg")).toBeEnabled();
  await expect(box(page)).toHaveValue("Evidence");
  await expect(comments(page).getByRole("article")).toHaveCount(0);
  expect(await storedFiles(page)).toEqual({});
});

test("deleting a comment takes its files, and Undo brings both back", async ({ page }) => {
  await openCard(page);
  await comments(page).getByRole("button", { name: "Attach to this comment" }).click();
  await send(page).click();
  await comments(page).getByRole("article").hover();
  await comments(page).getByRole("button", { name: "Delete comment" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("Deleted the comment and its 2 files");
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(section(page).getByRole("listitem")).toHaveCount(2);
  await expect(comments(page).getByRole("article")).toHaveCount(1);
});

test("a comment with files can lose its text, and keeps its files when edited", async ({ page }) => {
  await openCard(page);
  await box(page).fill("Evidence");
  await drop(page, ["/tmp/run.log"], "comment");
  await send(page).click();
  const article = comments(page).getByRole("article");
  await article.getByRole("button", { name: "Edit comment" }).click();
  await article.getByRole("textbox").fill("");
  await article.getByRole("button", { name: "Save" }).click();
  await expect(article).not.toContainText("Evidence");
  await expect(article.getByRole("button", { name: "run.log" })).toBeVisible();
  await expect.poll(async () => (await savedCard(page)).comments).toMatchObject([{ text: "" }]);

  // Without its last file, it still says what it is
  await section(page).getByRole("button", { name: "More actions for run.log" }).click();
  await page.getByRole("menuitem", { name: "Remove", exact: true }).click();
  await expect(article).toContainText("Comment without text");
  await article.getByRole("button", { name: "Edit comment" }).click();
  await expect(article.getByRole("button", { name: "Save" })).toBeDisabled();
});

test.describe("with links to other cards", () => {
  test.use({
    saved: { boards: [
      { id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [
        { id: "c1", number: 1, name: "Write pricing page copy", blockedBy: [2, 3] }, { id: "c2", number: 2, name: "Same board", parent: 1 },
      ] }] },
      { id: "other", title: "Other", columns: [{ id: "x", title: "Todo", cards: [{ id: "c3", number: 3, name: "Other board" }] }] },
    ], pins: [], lastCardNumber: 3 },
  });

  test("an unsent comment stays with its card when I open another one", async ({ page }) => {
    const editor = await openCard(page);
    await box(page).fill("Half a comment");
    await drop(page, ["/tmp/run.log"], "comment");
    await editor.getByRole("button", { name: "#2 Same board" }).first().click();
    await expect(editor.getByRole("textbox", { name: "Card name" })).toHaveValue("Same board");
    await expect(box(page)).toHaveValue("");
    await expect(comments(page).getByRole("button", { name: /^Remove/ })).toHaveCount(0);
    await editor.getByRole("button", { name: "#1 Write pricing page copy" }).first().click();
    await expect(box(page)).toHaveValue("Half a comment");
    await expect(draft(page, "run.log")).toBeVisible();
  });

  test("going to another board asks first, as that closes the card", async ({ page }) => {
    const editor = await openCard(page);
    await drop(page, ["/tmp/run.log"], "comment");
    await editor.getByRole("button", { name: "#3 Other board" }).click();
    await question(page).getByRole("button", { name: "Cancel" }).click();
    await expect(draft(page, "run.log")).toBeVisible();
    await expect(page).toHaveURL(/launch/);
    await editor.getByRole("button", { name: "#3 Other board" }).click();
    await question(page).getByRole("button", { name: "Discard" }).click();
    await expect(page).toHaveURL(/other/);
    await expect(editor.getByRole("textbox", { name: "Card name" })).toHaveValue("Other board");
  });
});

test.describe("with many files", () => {
  const at = (n: number) => new Date(Date.UTC(2026, 11, 1, 9, n)).toISOString();
  const attachments = Array.from({ length: 7 }, (_, n) => ({
    id: `a${n}`, kind: "link", name: `Link ${n}`, url: "https://example.com", addedBy: n % 2 ? "agent" : "user", createdAt: at(n), ...(n > 4 ? { commentId: "m1" } : {}),
  }));
  test.use({
    saved: { boards: [{ id: "launch", title: "Launch", columns: [{ id: "todo", title: "Todo", cards: [{
      id: "c1", number: 1, name: "Write pricing page copy", attachments, comments: [{ id: "m1", author: "user", text: "See these", createdAt: at(6) }],
    }] }] }], pins: [], lastCardNumber: 1 },
  });

  test("the card shows the latest four, and Show all groups, finds and jumps", async ({ page }) => {
    await openCard(page);
    await expect(section(page).getByRole("listitem")).toHaveCount(4);
    await section(page).getByRole("button", { name: "Show all 7" }).click();
    const all = page.getByRole("dialog", { name: "All attachments" });
    await expect(all.getByRole("listitem")).toHaveCount(7);
    await expect(all).toContainText("Added in comments");
    await all.getByRole("searchbox").fill("Link 3");
    await expect(all.getByRole("listitem")).toHaveCount(1);
    await all.getByRole("searchbox").fill("");
    await all.getByRole("button", { name: "See these" }).click();
    await expect(all).toHaveCount(0);
    await expect(page.locator("#comment-m1")).toBeFocused();
  });
});
