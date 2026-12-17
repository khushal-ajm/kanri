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

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { agentTest } from "../testing";

// The Tauri store plugin is the one external system: an in-memory file whose
// `disk` holds what the last successful save wrote.
const tauriFile = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  disk: {} as Record<string, unknown>,
  failSaves: false,
  reset(disk: Record<string, unknown> = {}) {
    this.disk = JSON.parse(JSON.stringify(disk));
    this.data = JSON.parse(JSON.stringify(disk));
    this.failSaves = false;
  },
}));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      return tauriFile.data[key];
    }
    async set(key: string, value: unknown) {
      tauriFile.data[key] = JSON.parse(JSON.stringify(value));
    }
    async save() {
      if (tauriFile.failSaves) throw new Error("disk full");
      tauriFile.disk = JSON.parse(JSON.stringify(tauriFile.data));
    }
  },
}));

const card = (description: string): Card => ({ id: "c1", number: 7, name: "Write docs", description });

const board = (description: string): Board => ({
  id: "app",
  title: "App",
  columns: [{ id: "todo", title: "Todo", cards: [card(description)] }],
});

const savedDescription = () =>
  (tauriFile.disk.boards as Board[])[0]!.columns[0]!.cards[0]!.description;

/** Kanri with one card, #7, loaded from disk; returns the harness and the card's current version. */
const kanriWith = async (description: string) => {
  tauriFile.reset({ boards: [board(description)], lastCardNumber: 7 });
  const harness = agentTest();
  await harness.boards.init();
  const { version } = await harness.call.ok("kanri_get_card", { cardNumber: 7 });
  return { ...harness, version };
};

describe("kanri_set_description", () => {
  beforeEach(() => tauriFile.reset());

  it("replaces the description with Markdown, saved before it replies", async () => {
    const { call, version } = await kanriWith("<p>Old <strong>notes</strong></p>");

    const result = await call.ok("kanri_set_description", {
      cardNumber: 7,
      version,
      mode: "replace",
      markdown: "## Plan\n\n- Draft\n- Review",
    });

    expect(savedDescription()).toBe("<h2>Plan</h2><ul><li><p>Draft</p></li><li><p>Review</p></li></ul>");
    const after = await call.ok("kanri_get_card", { cardNumber: 7 });
    expect(after.card.description).toBe("## Plan\n\n- Draft\n- Review");
    expect(result).toEqual({ cardNumber: 7, version: after.version, previous: { description: "Old **notes**" } });
    expect(result.version).not.toBe(version);
  });

  it("appends Markdown as new paragraphs at the end", async () => {
    const { call, version } = await kanriWith("<p>Existing</p>");

    await call.ok("kanri_set_description", { cardNumber: 7, version, mode: "append", markdown: "Note one\n\nNote two" });

    expect(savedDescription()).toBe("<p>Existing</p><p>Note one</p><p>Note two</p>");
  });

  it("appends to an empty description", async () => {
    const { call, version } = await kanriWith("");

    const result = await call.ok("kanri_set_description", { cardNumber: 7, version, mode: "append", markdown: "First" });

    expect(savedDescription()).toBe("<p>First</p>");
    expect(result.previous).toEqual({ description: "" });
  });

  it("clears the description when replacing with empty Markdown", async () => {
    const { call, version } = await kanriWith("<p>Gone</p>");

    await call.ok("kanri_set_description", { cardNumber: 7, version, mode: "replace", markdown: "" });

    expect(savedDescription()).toBe("");
  });

  it("refuses a stale version and writes nothing", async () => {
    const { call } = await kanriWith("<p>Mine</p>");

    const error = await call.error("kanri_set_description", {
      cardNumber: 7,
      version: "stale",
      mode: "replace",
      markdown: "Theirs",
    });

    expect(error).toBe("card changed since you read it; call kanri_get_card and retry");
    expect((await call.ok("kanri_get_card", { cardNumber: 7 })).card.description).toBe("Mine");
  });

  it("refuses Markdown over 50,000 characters, stating the limit", async () => {
    const { call, version } = await kanriWith("");

    const error = await call.error("kanri_set_description", {
      cardNumber: 7,
      version,
      mode: "replace",
      markdown: "a".repeat(50_001),
    });

    expect(error).toContain("50,000");
    await call.ok("kanri_set_description", { cardNumber: 7, version, mode: "replace", markdown: "a".repeat(50_000) });
  });

  it("refuses an append that would take the description over 50,000 characters, and writes nothing", async () => {
    const { call, version } = await kanriWith(`<p>${"a".repeat(40_000)}</p>`);

    const error = await call.error("kanri_set_description", {
      cardNumber: 7,
      version,
      mode: "append",
      markdown: "b".repeat(10_000),
    });

    expect(error).toContain("50,000");
    expect(savedDescription()).toBe(`<p>${"a".repeat(40_000)}</p>`);
    // Two paragraphs are 40,000 + 2 newlines + 9,998: exactly at the limit
    await call.ok("kanri_set_description", { cardNumber: 7, version, mode: "append", markdown: "b".repeat(9_998) });
  });

  it("refuses an unknown mode or card", async () => {
    const { call, version } = await kanriWith("");

    expect(await call.error("kanri_set_description", { cardNumber: 7, version, mode: "prepend", markdown: "x" })).toMatch(
      /mode/,
    );
    expect(await call.error("kanri_set_description", { cardNumber: 99, version, mode: "replace", markdown: "x" })).toContain(
      "No card #99",
    );
  });

  it("reports a failed save as an error", async () => {
    const { call, version } = await kanriWith("");
    tauriFile.failSaves = true;

    const result = await call("kanri_set_description", { cardNumber: 7, version, mode: "replace", markdown: "x" });

    expect(result.isError).toBe(true);
  });
});
