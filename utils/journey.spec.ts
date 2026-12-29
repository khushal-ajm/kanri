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
import type { Board, BoardJourney, Card, Column } from "@/types/kanban-types";
import * as journey from "./journey";
import { columnStage, journeyOf, matchesRelease, placeAmong, withDeployment } from "./journey";

// Most tests are about a column known only by its name, on a board that was not customised
type Place = string | Pick<Column, "title" | "journeyStep">;
const place = (column: Place) => (typeof column === "string" ? { title: column } : column);
const journeyView = (c: Card, column: Place, setup?: BoardJourney) => journey.journeyView(c, place(column), { journey: setup });
const isOnJourney = (c: Card, column: Place, setup?: BoardJourney) => journey.isOnJourney(c, place(column), { journey: setup });
const updateFinishedAt = (c: Card, column: string, wasFinished: boolean, now?: Date) =>
  journey.updateFinishedAt(c, place(column), {}, wasFinished, now);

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
    expect(["Live bugs", "Live support", "Not in progress", "Progress reports"].map(columnStage)).toEqual(Array(4).fill("waiting"));
  });

  it("ignores emoji, numbering and separators around a name", () => {
    expect(["✅ Done", "1. Done", "Live 🚀", "🚧 In_progress", "In-progress", "[QA]"].map(columnStage)).toEqual(
      ["finished", "finished", "finished", "progress", "progress", "testing"],
    );
  });

  it("reads other common names for the same stages", () => {
    expect(["All done", "Deployed", "Resolved", "Live on production"].map(columnStage)).toEqual(Array(4).fill("finished"));
    expect(["In development", "Development", "Active", "Working on", "Implementation"].map(columnStage)).toEqual(Array(5).fill("progress"));
    expect(["Tested", "Staging", "UAT"].map(columnStage)).toEqual(Array(3).fill("testing"));
  });

  it("does not take work that still needs something for finished", () => {
    expect(["Released to QA", "Shipped to staging", "Deployed to dev", "Done (needs QA)", "Done, needs review"].map(columnStage)).toEqual(
      ["testing", "testing", "testing", "testing", "review"],
    );
  });
});

describe("journeyView", () => {
  it("starts a new card at Decide", () => {
    const view = journeyView(card("a"), "Backlog");
    expect([view.current, view.passed, view.steps.length]).toEqual(["decide", 0, 7]);
  });

  it("puts uncommitted work at Commit", () => {
    expect(journeyView(card("a", tagged("uncommitted code")), "In progress").current).toBe("commit");
  });

  it("puts work in review at Merge", () => {
    expect(journeyView(card("a"), "In review").current).toBe("merge");
  });

  it("goes on after the furthest environment, leaving a missed one open", () => {
    const view = journeyView(card("a", tagged("on dev", "on stage")), "Testing");
    expect([view.current, view.release?.last?.id, view.release?.next?.id]).toEqual(["release", "stage", "prod"]);
    expect(view.release!.environments.map(({ state }) => state)).toEqual(["done", "todo", "done", "todo"]);
  });

  it("lets what the user set win over the column and tags", () => {
    const steps = { qa: "skipped", prod: "done", dev: "todo" } as const;
    const view = journeyView(card("a", { ...tagged("on dev", "on stage"), journey: { steps } }), "Testing");
    expect(view.current).toBe("confirm");
    expect(view.steps.filter(({ state }) => state === "todo").map(({ step }) => step)).toEqual(["confirm"]);
    expect(view.release!.environments.map(({ state }) => state)).toEqual(["todo", "skipped", "done", "done"]);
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
    const steps = Object.fromEntries(journeyView(card("a"), "Backlog").steps.map(({ step }) => [step, step === "release" ? ("skipped" as const) : ("done" as const)]));
    expect(journeyView(card("a", { journey: { steps } }), "Testing").isFinished).toBe(true);
  });
});

const environments = (...names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));
const released = (...ids: string[]) => ({ journey: { steps: Object.fromEntries(ids.map((id): [string, "done"] => [id, "done"])) } });

describe("environments of a board", () => {
  const steps = [{ id: "build" }, { id: "release" }, { id: "confirm" }];
  const next = (names: string[], ...reached: string[]) =>
    journeyView(card("a", released(...reached)), "In progress", { steps, environments: environments(...names) }).release!.next?.id ?? null;

  it("goes through each board's own series", () => {
    expect(["", "dev", "qa", "stage", "prod"].map((_, i, all) => next(["Dev", "QA", "Stage", "Prod"], ...all.slice(1, i + 1)))).toEqual(["dev", "qa", "stage", "prod", null]);
    expect(next(["Dev", "Stage", "Prod"], "dev")).toBe("stage");
    expect(next(["Dev", "Prod"], "dev")).toBe("prod");
  });

  it("has no release step without environments", () => {
    const view = journeyView(card("a"), "In progress", { steps, environments: [] });
    expect([view.steps.map(({ step }) => step), view.release]).toEqual([["build", "confirm"], null]);
  });

  it("finishes the release step at the last environment that is needed", () => {
    const setup = { steps, environments: environments("Dev", "Stage", "Prod") };
    const state = (c: Card) => journeyView(c, "In progress", setup).steps.find(({ step }) => step === "release")!.state;
    expect(state(card("a", released("dev", "prod")))).toBe("done");
    expect(state(card("a", { journey: { steps: { dev: "done", stage: "done", prod: "skipped" } } }))).toBe("done");
    expect(state(card("a", { journey: { steps: { dev: "skipped", stage: "skipped", prod: "skipped" } } }))).toBe("skipped");
    expect(state(card("a", released("dev", "stage")))).toBe("todo");
  });

  it("reads tags by the environment's name, short or long", () => {
    const last = (tag: string, name: string) =>
      journeyView(card("a", tagged(tag)), "In progress", { steps, environments: [{ id: "x", name }] }).release!.last?.id;
    expect([last("on staging", "Stage"), last("On prod", "Production"), last("on UAT", "UAT"), last("on qa", "UAT")]).toEqual(["x", "x", "x", undefined]);
  });

  it("takes the latest deployment as the last one, or the furthest when there is no date", () => {
    const setup = { steps, environments: environments("Dev", "Stage") };
    const last = (releases?: Record<string, string>) =>
      journeyView(card("a", { journey: { ...released("dev", "stage").journey, releases } }), "Testing", setup).release!.last?.id;
    expect(last()).toBe("stage");
    expect(last({ dev: "2026-12-20T10:00:00.000Z", stage: "2026-12-10T10:00:00.000Z" })).toBe("dev");
    expect(last({ dev: "2026-12-20T10:00:00.000Z" })).toBe("stage");
  });
});

describe("withDeployment", () => {
  const now = new Date("2026-12-26T10:00:00.000Z");

  it("records when a card was deployed, and takes it back", () => {
    const deployed = withDeployment(card("a"), "dev", "deployed", {}, now);
    expect(deployed).toEqual({ steps: { dev: "done" }, releases: { dev: now } });
    expect(withDeployment(card("a", { journey: deployed }), "dev", "clear", {}, now)).toEqual({ steps: {}, releases: {} });
  });

  it("needs the release step again once the card is deployed", () => {
    const c = card("a", { journey: { steps: { release: "skipped" } } });
    expect(withDeployment(c, "dev", "deployed", {}, now).steps).toEqual({ dev: "done" });
  });

  it("forgets the date of an environment that is not needed", () => {
    const c = card("a", { journey: { steps: { dev: "done" }, releases: { dev: now } } });
    expect(withDeployment(c, "dev", "skipped", {}, now)).toEqual({ steps: { dev: "skipped" }, releases: {} });
  });

  it("takes back a deployment that a tag still claims", () => {
    expect(withDeployment(card("a", tagged("on dev")), "dev", "clear", {}, now).steps).toEqual({ dev: "todo" });
  });
});

describe("matchesRelease", () => {
  const setup = { steps: [{ id: "release" }], environments: environments("Dev", "Stage", "Prod") };
  const view = (...reached: string[]) => journeyView(card("a", released(...reached)), "Testing", setup);

  it("finds where cards are and where they are not", () => {
    const at = [view(), view("dev"), view("dev", "stage"), view("dev", "stage", "prod")];
    const found = (filter: string) => at.map((v) => matchesRelease(v, filter));
    expect(found("none")).toEqual([true, false, false, false]);
    expect(found("furthest:stage")).toEqual([false, false, true, false]);
    expect(found("missing:prod")).toEqual([true, true, true, false]);
  });

  it("leaves out cards that need no release", () => {
    const skipped = journeyView(card("a", { journey: { steps: { release: "skipped" } } }), "Testing", setup);
    expect(["none", "missing:prod"].map((filter) => matchesRelease(skipped, filter))).toEqual([false, false]);
  });
});

describe("a customised board", () => {
  const setup: BoardJourney = {
    steps: [{ id: "s1", name: "Outline" }, { id: "s2", name: "Entwurf" }, { id: "s3", name: "Edit" }],
    environments: [],
  };
  const at = (journeyStep: string | undefined, title = "Spalte") => ({ title, journeyStep });

  it("puts a card at the step of its column, whatever the column is called", () => {
    const view = journeyView(card("a"), at("s2"), setup);
    expect([view.current, view.passed, view.isFinished]).toEqual(["s2", 1, false]);
    expect(isOnJourney(card("a"), at("s2"), setup)).toBe(true);
  });

  it("finishes a card in a finished column, with every step done", () => {
    const view = journeyView(card("a"), at("finished", "Erledigt"), setup);
    expect([view.isFinished, view.passed, view.steps.length]).toEqual([true, 3, 3]);
  });

  it("leaves out a column that is set to, even when its name says otherwise", () => {
    expect(isOnJourney(card("a"), at("none", "In progress"), setup)).toBe(false);
    expect(isOnJourney(card("a"), at("none", "Done"), setup)).toBe(false);
  });

  it("goes by the name of a column that is not set, or set to a step since removed", () => {
    for (const step of [undefined, "gone"]) {
      expect(isOnJourney(card("a"), at(step, "In progress"), setup)).toBe(true);
      expect(journeyView(card("a"), at(step, "Done"), setup).isFinished).toBe(true);
      expect(isOnJourney(card("a"), at(step, "Backlog"), setup)).toBe(false);
    }
  });

  it("goes on to the next step when the user finishes the column's step", () => {
    expect(journeyView(card("a", { journey: { steps: { s2: "done" } } }), at("s2"), setup).current).toBe("s3");
  });

  it("ignores steps that were removed", () => {
    const c = card("a", { journey: { steps: { polish: "todo" } } });
    expect(journeyView(c, at("finished"), setup).isFinished).toBe(true);
    expect(isOnJourney(c, "Backlog", setup)).toBe(false);
  });

  it("follows the column when a deployed card goes back to an earlier step", () => {
    const steps = [{ id: "build" }, { id: "release" }];
    const view = journeyView(card("a", released("dev")), at("build"), { steps, environments: environments("Dev", "Prod") });
    expect([view.current, view.release?.last?.id]).toEqual(["build", "dev"]);
  });

  it("shows finished work that was never released", () => {
    const view = journeyView(card("a"), at("finished"), { steps: [{ id: "build" }, { id: "release" }], environments: environments("Dev", "Prod") });
    expect([view.isFinished, view.release?.last, view.release?.next?.id]).toEqual([true, null, "dev"]);
  });

  it("keeps the points of a removed step, on the step the card is at", () => {
    const view = journeyView(card("a"), at("s2"), setup);
    expect(["s1", "polish"].map((step) => journey.pointStep(step, view))).toEqual(["s1", "s2"]);
    const builtIn = journeyView(card("a", tagged("on dev")), "Testing");
    expect(journey.pointStep("qa", builtIn)).toBe("release");
  });
});

describe("why a step is done", () => {
  const reason = (c: Card, column: Place, step: string, setup?: BoardJourney) =>
    journeyView(c, column, setup).steps.find((view) => view.step === step)!.reason;

  it("says what it was read from", () => {
    expect(reason(card("a"), "In review", "build")).toBe("column");
    expect(reason(card("a", tagged("uncommitted code")), "Backlog", "build")).toBe("tags");
    expect(reason(card("a", tagged("on dev")), "In progress", "merge")).toBe("release");
    expect(reason(card("a", { journey: { steps: { build: "done" } } }), "In review", "build")).toBe("user");
  });

  it("says nothing about an open step, unless the user opened it", () => {
    expect(reason(card("a"), "In review", "confirm")).toBeUndefined();
    expect(reason(card("a", { journey: { steps: { build: "todo" } } }), "In review", "build")).toBe("user");
  });
});

describe("isOnJourney", () => {
  it("holds work in progress, uncommitted work and finished work", () => {
    expect(isOnJourney(card("a"), "In progress")).toBe(true);
    expect(isOnJourney(card("a", tagged("uncommitted code")), "Blocked")).toBe(true);
    expect(isOnJourney(card("a"), "Done")).toBe(true);
  });

  it("holds a card all the way from In progress to Done", () => {
    expect(["In progress", "In review", "Testing", "Done"].map((column) => isOnJourney(card("a"), column))).toEqual([true, true, true, true]);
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
    expect(ahead.map((item) => item.card.name)).toEqual(["urgent", "placed", "plain", "low"]);
  });

  it("puts a new card after the ones at least as important, leaving the user's order as it is", () => {
    const placed = (name: string, position: number, priority?: Card["priority"]) => card(name, { number: position, priority, journey: { position } });
    const order = (...cards: Card[]) => journeyOf([board("b", { "In progress": cards })]).ahead.map((item) => item.card.name);
    const mine = [placed("low", 1, "low"), placed("high", 2, "high"), placed("plain", 3)];
    expect(order(...mine, card("new urgent", { number: 9, priority: "urgent" }))).toEqual(["new urgent", "low", "high", "plain"]);
    expect(order(...mine, card("new medium", { number: 9, priority: "medium" }))).toEqual(["low", "high", "new medium", "plain"]);
    expect(order(...mine, card("new low", { number: 9, priority: "low" }))).toEqual(["low", "high", "plain", "new low"]);
  });
});

describe("placeAmong", () => {
  it("puts a card at a place in the list shown, past the hidden cards", () => {
    expect(placeAmong([1, 2, 3, 4, 5], [1, 3, 5], 1, 1)).toEqual([2, 3, 1, 4, 5]);
    expect(placeAmong([1, 2, 3, 4, 5], [1, 3, 5], 1, 2)).toEqual([2, 3, 4, 5, 1]);
    expect(placeAmong([1, 2, 3, 4, 5], [1, 3, 5], 5, 1)).toEqual([1, 2, 5, 3, 4]);
    expect(placeAmong([1, 2, 3, 4, 5], [3, 5], 5, 0)).toEqual([1, 2, 5, 3, 4]);
  });

  it("changes nothing at its own place or outside the list shown", () => {
    expect(placeAmong([1, 2, 3], [2, 3], 2, 0)).toEqual([1, 2, 3]);
    expect(placeAmong([1, 2, 3], [2, 3], 2, -1)).toEqual([1, 2, 3]);
    expect(placeAmong([1, 2, 3], [1, 2], 2, 2)).toEqual([1, 2, 3]);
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
