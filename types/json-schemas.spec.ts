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
import type { Board, Card } from "./kanban-types";
import { kanriBoardSchema, kanriJsonSchema } from "./json-schemas";

const kanriTheme = Object.fromEntries(
  ["accent", "accentDarker", "bgPrimary", "elevation1", "elevation2", "elevation3",
    "text", "textButtons", "textD1", "textD2", "textD3", "textD4"].map((key) => [key, "#000"])
);

const importCard = (card: object) =>
  kanriBoardSchema.parse({
    id: "b",
    title: "B",
    columns: [{ id: "c", title: "C", cards: [{ name: "Card", ...card }] }],
  }).columns[0]!.cards[0]!;

describe("importing cards", () => {
  it("keeps the type and priority", () => {
    expect(importCard({ type: "bug", priority: "high" })).toMatchObject({ type: "bug", priority: "high" });
  });

  it("keeps a valid card number and drops an invalid one", () => {
    expect(importCard({ number: 142 }).number).toBe(142);
    for (const number of [0, -3, 1.5, "142", null]) expect(importCard({ number }).number).toBeUndefined();
  });

  it("accepts cards without them, or with values it does not know", () => {
    for (const card of [{}, { type: "epic", priority: 7 }, { type: null, priority: null }]) {
      const imported = importCard(card);
      expect([imported.name, imported.type, imported.priority]).toEqual(["Card", undefined, undefined]);
    }
  });
});

describe("importing comments", () => {
  it("drops a comment it can't read, keeping the card and its other comments", () => {
    const good = { id: "m1", author: "user", text: "Hi", createdAt: "2026-12-11T09:00:00.000Z" };
    const imported = importCard({ comments: [good, { id: "m2", author: "robot", text: "x" }, { text: 5 }] });
    expect(imported.comments).toEqual([good]);
  });

  it("drops a comment that is empty, only spaces, or over 10,000 characters", () => {
    const comment = (text: string) => ({ id: text.slice(0, 3), author: "user", text, createdAt: "2026-12-11T09:00:00.000Z" });
    const longest = comment("a".repeat(10_000));
    const imported = importCard({ comments: [comment(""), comment(" \n "), comment("b".repeat(10_001)), longest] });
    expect(imported.comments).toEqual([longest]);
  });
});

describe("importing card links", () => {
  it("removes repeats from a blocked-by list and keeps at most 50, instead of rejecting the file", () => {
    expect(importCard({ blockedBy: [3, 7, 3, 9, 7] }).blockedBy).toEqual([3, 7, 9]);
    const many = Array.from({ length: 60 }, (_, i) => i + 1);
    expect(importCard({ blockedBy: [...many, 1] }).blockedBy).toEqual(many.slice(0, 50));
  });
});

describe("importing a journey", () => {
  it("keeps what the user set", () => {
    const journey = {
      isOn: true,
      position: 3,
      steps: { polish: "todo", qa: "skipped" },
      points: [{ id: "p1", step: "polish", text: "Align the buttons", finished: false }],
      finishedAt: "2026-12-20T09:00:00.000Z",
    };
    expect(importCard({ journey }).journey).toEqual(journey);
  });

  it("drops a journey it can't read, keeping the card", () => {
    const imported = importCard({ journey: "soon" });
    expect([imported.name, imported.journey]).toEqual(["Card", undefined]);
  });

  it("drops only the parts of a journey it can't read", () => {
    const point = { id: "p1", step: "polish", text: "Align the buttons", finished: false };
    const journey = {
      isOn: false,
      position: "first",
      steps: { polish: "todo", qa: "maybe", launch: "done" },
      points: [point, { ...point, id: "p2", step: "launch" }, { text: "No step" }],
      finishedAt: "soon",
    };
    expect(importCard({ journey }).journey).toEqual({
      isOn: false,
      steps: { polish: "todo", launch: "done" },
      points: [point, { ...point, id: "p2", step: "launch" }],
    });
  });

  it("keeps the dates of releases, dropping those it can't read", () => {
    const journey = { steps: { dev: "done" }, releases: { dev: "2026-12-20T09:00:00.000Z", prod: "soon" } };
    expect(importCard({ journey }).journey).toEqual({ steps: { dev: "done" }, releases: { dev: "2026-12-20T09:00:00.000Z" } });
  });
});

describe("importing a board's journey", () => {
  const importBoard = (journey: unknown, journeyStep?: unknown) =>
    kanriBoardSchema.parse({ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [], journeyStep }], journey });

  it("keeps its steps, environments and columns", () => {
    const journey = { steps: [{ id: "build" }, { id: "s1", name: "Edit" }], environments: [{ id: "dev", name: "Dev" }] };
    const board = importBoard(journey, "s1");
    expect([board.journey, board.columns[0]!.journeyStep]).toEqual([journey, "s1"]);
  });

  it("goes back to the built-in steps when it can't read them, keeping the board", () => {
    const board = importBoard({ steps: "all" }, 5);
    expect([board.title, board.journey, board.columns[0]!.journeyStep]).toEqual(["B", undefined, undefined]);
  });
});

describe("importing a board", () => {
  // `Required` makes this fail to type-check when the board or card types gain a field; coverId is optional
  const card = {
    color: "bg-red-600",
    description: "Ship it",
    dueDate: "2026-12-24T09:00:00.000Z",
    id: "card",
    isDueDateCounterRelative: true,
    isDueDateCompleted: true,
    name: "Card",
    number: 142,
    priority: "urgent",
    tasks: [{ id: "t", finished: true, name: "Subtask" }],
    type: "story",
    tags: [{ id: "tag", text: "Tag", style: "", color: null }],
    comments: [
      { id: "m1", author: "agent", agentName: "claude-code", text: "Tests **pass**", createdAt: "2026-12-11T09:00:00.000Z" },
      { id: "m2", author: "user", text: "Thanks", createdAt: "2026-12-12T09:00:00.000Z", editedAt: "2026-12-13T09:00:00.000Z" },
    ],
    blockedBy: [7, 9],
    parent: 3,
    journey: {
      isOn: true,
      position: 0,
      steps: { polish: "todo" },
      points: [{ id: "p", step: "polish", text: "Point", finished: true }],
      releases: { dev: "2026-12-19T09:00:00.000Z" },
      finishedAt: "2026-12-20T09:00:00.000Z",
    },
    attachments: [],
  } satisfies Required<Omit<Card, "coverId">>;

  const board = {
    background: { blur: "0px", brightness: "100%", src: "bg.png" },
    columns: [{ id: "c", title: "C", cards: [card], journeyStep: "s1" }],
    journey: { steps: [{ id: "s1", name: "Draft" }, { id: "release" }], environments: [{ id: "dev" }] },
    id: "b",
    lastEdited: "2026-12-10T09:00:00.000Z",
    createdAt: "2026-11-01T09:00:00.000Z",
    title: "B",
    globalTags: [{ id: "tag", text: "Tag", style: "", color: "bg-red-600" }],
    savedFilters: [{ id: "f", name: "Bugs", text: "", conditions: [{ field: "type", not: false, values: ["bug"], match: "any" }] }],
  } satisfies Required<Board>;

  it("keeps every board and card field", () => {
    expect(kanriBoardSchema.parse(board)).toEqual(board);
  });

  it("keeps every field in a full export", () => {
    const exported = { activeTheme: "dark", colors: kanriTheme, boards: [board] };
    expect(kanriJsonSchema.parse(exported).boards).toEqual([board]);
  });

  it("keeps the card number counter of a full export, dropping an invalid one", () => {
    expect(kanriJsonSchema.parse({ boards: [], lastCardNumber: 142 }).lastCardNumber).toBe(142);
    expect(kanriJsonSchema.parse({ boards: [], lastCardNumber: -1 }).lastCardNumber).toBeUndefined();
    expect(kanriJsonSchema.parse({ boards: [] }).lastCardNumber).toBeUndefined();
  });

  it("accepts a full export from someone who never changed the theme", () => {
    // The theme is only saved once it is changed, so it is exported as null
    const exported = { activeTheme: null, colors: null, boards: [board] };
    expect(kanriJsonSchema.parse(exported).boards).toEqual([board]);
  });

  it("accepts boards and cards from older exports without the newer fields", () => {
    const old = { id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{ name: "Card", dueDate: null }] }] };
    expect(kanriBoardSchema.parse(old)).toEqual(old);
  });
});

describe("attachments on import", () => {
  const parse = (card: object) =>
    kanriBoardSchema.parse({ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{ name: "Card", ...card }] }] }).columns[0]!.cards[0]!;
  const file = { id: "a1", kind: "file", name: "Shot", fileId: "tz4a98xxat96iws9zmbrgj3a", fileName: "shot.png", size: 10, addedBy: "user", createdAt: "2026-12-01T09:00:00.000Z" };
  const link = { id: "a2", kind: "link", name: "Site", url: "https://example.com", addedBy: "agent", agentName: "claude-code", createdAt: "2026-12-01T09:00:00.000Z" };
  const comment = { id: "m1", author: "user", text: "", createdAt: "2026-12-01T09:00:00.000Z" };

  it("keeps files, links and the cover", () => {
    expect(parse({ attachments: [file, link], coverId: "a1" })).toMatchObject({ attachments: [file, link], coverId: "a1" });
  });

  it("drops only the attachments it can't read or trust", () => {
    const bad = [{ ...file, fileId: "../../secret" }, { ...file, fileName: "../x" }, { ...link, url: "javascript:alert(1)" }, "nonsense"];
    expect(parse({ attachments: [...bad, link] }).attachments).toEqual([link]);
  });

  it("drops a later attachment that reuses an ID on the card", () => {
    expect(parse({ attachments: [file, { ...link, id: "a1" }] }).attachments).toEqual([file]);
  });

  it("drops a file whose name is not clean, such as a colon or a trailing space", () => {
    for (const fileName of ["a:b.png", "x.exe "]) {
      expect(parse({ attachments: [{ ...file, fileName }] }).attachments).toEqual([]);
    }
  });

  it("drops a cover that is not an image file", () => {
    const pdf = { ...file, id: "a3", fileName: "plan.pdf" };
    expect(parse({ attachments: [file, pdf, link], coverId: "a3" }).coverId).toBeUndefined();
    expect(parse({ attachments: [file, pdf, link], coverId: "a2" }).coverId).toBeUndefined();
    expect(parse({ attachments: [file, pdf, link], coverId: "a1" }).coverId).toBe("a1");
  });

  it("gives a file whose comment is gone to the card, and drops a cover that is gone", () => {
    const card = parse({ attachments: [{ ...file, commentId: "gone" }], coverId: "gone" });
    expect(card.attachments).toEqual([file]);
    expect(card.coverId).toBeUndefined();
  });

  it("keeps a comment without text only if it has files", () => {
    expect(parse({ comments: [comment], attachments: [{ ...file, commentId: "m1" }] }).comments).toHaveLength(1);
    expect(parse({ comments: [comment] }).comments).toHaveLength(0);
  });
});

describe("importing saved filters", () => {
  const importFilters = (savedFilters: unknown) => kanriBoardSchema.parse({ id: "b", title: "B", columns: [], savedFilters }).savedFilters;
  const good = { id: "f", name: "Bugs", text: "", conditions: [{ field: "type", not: false, values: ["bug"], match: "any" }] };

  it("keeps the good ones and drops the rest", () => {
    const unknownField = { ...good, conditions: [{ ...good.conditions[0], field: "mood" }] };
    expect(importFilters([good, unknownField, { name: "No ID" }, 5])).toEqual([good]);
  });

  it("does without them", () => {
    expect(importFilters(undefined)).toBeUndefined();
    expect(importFilters("nonsense")).toBeUndefined();
  });
});
