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

import { describe, expect, it } from "vitest";
import type { Board, Card } from "@/types/kanban-types";
import { columnStage, isOnJourney, journeyOf, journeyView, updateFinishedAt } from "./journey";

const card = (name: string, extra: Partial<Card> = {}): Card => ({ id: name, name, ...extra });
const tagged = (...names: string[]) => ({ tags: names.map((text) => ({ text })) });
const board = (id: string, columns: Record<string, Card[]>): Board => ({
  id,
  title: id,
  columns: Object.entries(columns).map(([title, cards]) => ({ id: title, title, cards })),
});
const doneSteps = (c: Card, column: string) =>
  journeyView(c, column).steps.filter(({ state }) => state === "done").map(({ step }) => step);

describe("columnStage", () => {
  it("reads common column names", () => {
    expect(
      ["Backlog", "Ready", "Blocked", "Work in progress", "Doing", "In review", "Testing", "Done", "Closed (no action)"].map(columnStage),
    ).toEqual(["waiting", "ready", "waiting", "progress", "progress", "review", "testing", "finished", "closed"]);
  });

  it("does not read a name that only contains such a word", () => {
    expect(["Not done", "Latest ideas", "Already seen"].map(columnStage)).toEqual(["waiting", "waiting", "waiting"]);
  });
});

describe("journeyView", () => {
  it("starts a new card at Decide", () => {
    const view = journeyView(card("a"), "Backlog");
    expect([view.current, view.passed, view.steps.length]).toEqual(["decide", 0, 10]);
  });

  it("puts uncommitted work at Commit", () => {
    expect(journeyView(card("a", tagged("uncommitted code")), "In progress").current).toBe("commit");
  });

  it("puts work in review at Merge", () => {
    expect(journeyView(card("a"), "In review").current).toBe("merge");
  });

  it("goes on after the furthest environment, leaving a missed one open", () => {
    const view = journeyView(card("a", tagged("on dev", "on stage")), "Testing");
    expect(view.current).toBe("prod");
    expect(view.steps.find(({ step }) => step === "qa")!.state).toBe("todo");
  });

  it("lets what the user set win over the column and tags", () => {
    const steps = { qa: "skipped", prod: "done", dev: "todo" } as const;
    const view = journeyView(card("a", { ...tagged("on dev", "on stage"), journey: { steps } }), "Testing");
    expect(view.current).toBe("confirm");
    expect(view.steps.filter(({ state }) => state === "todo").map(({ step }) => step)).toEqual(["dev", "confirm"]);
  });

  it("is finished in a Done column, even when an environment was missed", () => {
    expect(journeyView(card("a", tagged("on dev")), "Done")).toMatchObject({ isFinished: true, current: null });
  });

  it("leaves out the release steps of finished work that was never released", () => {
    expect(doneSteps(card("a"), "Done")).toEqual(["decide", "build", "confirm"]);
  });

  it("is open again when the user reopens a step", () => {
    const view = journeyView(card("a", { journey: { steps: { polish: "todo" } } }), "Done");
    expect([view.isFinished, view.current]).toEqual([false, "polish"]);
  });

  it("is finished once every step is done or not needed, whatever the column", () => {
    const steps = Object.fromEntries(journeyView(card("a"), "Backlog").steps.map(({ step }) => [step, step === "qa" ? "skipped" : "done"]));
    expect(journeyView(card("a", { journey: { steps } }), "Testing").isFinished).toBe(true);
  });
});

describe("isOnJourney", () => {
  it("holds work in progress, uncommitted work and finished work", () => {
    expect(isOnJourney(card("a"), "In progress")).toBe(true);
    expect(isOnJourney(card("a", tagged("uncommitted code")), "Blocked")).toBe(true);
    expect(isOnJourney(card("a"), "Done")).toBe(true);
  });

  it("leaves out waiting cards, closed cards and dividers", () => {
    expect(isOnJourney(card("a"), "Backlog")).toBe(false);
    expect(isOnJourney(card("a"), "Closed (no action)")).toBe(false);
    expect(isOnJourney(card("---"), "In progress")).toBe(false);
  });

  it("keeps a waiting card once the user has worked on its journey", () => {
    expect(isOnJourney(card("a", { ...tagged("uncommitted code"), journey: { steps: { commit: "done" } } }), "Blocked")).toBe(true);
    expect(isOnJourney(card("a", { journey: { steps: { decide: "done" } } }), "Blocked")).toBe(true);
    expect(isOnJourney(card("a", { journey: { steps: {}, points: [] } }), "Blocked")).toBe(false);
  });

  it("follows the user's choice", () => {
    expect(isOnJourney(card("a", { journey: { isOn: true } }), "Backlog")).toBe(true);
    expect(isOnJourney(card("a", { journey: { isOn: false } }), "In progress")).toBe(false);
  });
});

describe("journeyOf", () => {
  it("joins the boards: finished by date with undated first, ahead by place, priority and number", () => {
    const boards = [
      board("now", {
        "In progress": [
          card("low", { number: 1, priority: "low" }),
          card("urgent", { number: 9, priority: "urgent" }),
          card("plain", { number: 3 }),
          card("placed", { number: 8, journey: { position: 0 } }),
        ],
      }),
      board("archive", {
        Done: [
          card("later", { number: 4, journey: { finishedAt: "2026-12-20T10:00:00.000Z" } }),
          card("sooner", { number: 5, journey: { finishedAt: new Date("2026-12-10T10:00:00.000Z") } }),
          card("undated", { number: 6 }),
        ],
      }),
    ];
    const { finished, ahead } = journeyOf(boards);
    expect(finished.map((item) => item.card.name)).toEqual(["undated", "sooner", "later"]);
    expect(ahead.map((item) => item.card.name)).toEqual(["placed", "urgent", "plain", "low"]);
  });
});

describe("updateFinishedAt", () => {
  const now = new Date("2026-12-25T10:00:00.000Z");

  it("dates a card once and forgets it when the card is opened again", () => {
    const c = card("a", { journey: { position: 2 } });
    updateFinishedAt(c, "Done", false, now);
    updateFinishedAt(c, "Done", true);
    expect(c.journey).toEqual({ position: 2, finishedAt: now });
    updateFinishedAt(c, "In progress", true);
    expect(c.journey).toEqual({ position: 2 });
  });

  it("adds nothing to an unfinished card, a divider, or a card that was already finished", () => {
    const [open, divider, old] = [card("a"), card("---"), card("b")];
    updateFinishedAt(open, "Backlog", false, now);
    updateFinishedAt(divider, "Done", false, now);
    updateFinishedAt(old, "Done", true, now);
    expect([open.journey, divider.journey, old.journey]).toEqual([undefined, undefined, undefined]);
  });
});
