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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Board, BoardJourney, Card } from "@/types/kanban-types";
import { tauriFile } from "../fake-tauri-store";
import { agentTest } from "../testing";

vi.mock("@tauri-apps/plugin-store", () => import("../fake-tauri-store"));

const now = new Date("2026-12-29T12:00:00.000Z");
const card = (extra: Partial<Card> = {}): Card => ({ id: "c7", number: 7, name: "Card", tasks: [], tags: [], ...extra });
const project: BoardJourney = {
  steps: [{ id: "build" }, { id: "s-demo", name: "Demo" }, { id: "release" }],
  environments: [{ id: "dev" }, { id: "e-uat", name: "UAT" }, { id: "prod" }],
};
const start = async (one: Card, journey?: BoardJourney) => {
  const test = agentTest({ agent: "claude-code" });
  const board: Board = { id: "app", title: "App", ...(journey ? { journey } : {}), columns: [{ id: "wip", title: "In progress", cards: [one] }] };
  tauriFile.reset({ boards: [board], lastCardNumber: 7 });
  await test.boards.init();
  const read = async () => (await test.call.ok("kanri_get_card", { cardNumber: 7 })).card.journey;
  return { ...test, read };
};

beforeEach(() => void vi.useFakeTimers({ now, toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

describe("a card's journey in kanri_get_card", () => {
  it("shows the board's own steps and environments, and the feedback on each step", async () => {
    const { read } = await start(
      card({
        journey: {
          steps: { dev: "done", "e-uat": "skipped" },
          releases: { dev: "2026-12-20T09:00:00.000Z" },
          points: [
            { id: "p1", step: "s-demo", text: "Align the buttons", finished: false },
            { id: "p2", step: "qa", text: "From an old step", finished: true },
          ],
        },
      }),
      project,
    );
    expect(await read()).toEqual({
      isOnJourney: true,
      isFinished: false,
      finishedAt: null,
      currentStep: "release",
      steps: [
        { id: "build", name: "Build", state: "done" },
        { id: "s-demo", name: "Demo", state: "done" },
        { id: "release", name: "Release", state: "todo" },
      ],
      environments: [
        { id: "dev", name: "Dev", state: "deployed", deployedAt: "2026-12-20T09:00:00.000Z" },
        { id: "e-uat", name: "UAT", state: "notNeeded", deployedAt: null },
        { id: "prod", name: "Production", state: "notDeployed", deployedAt: null },
      ],
      lastDeployedTo: "dev",
      feedback: [
        { id: "p1", step: "s-demo", text: "Align the buttons", finished: false },
        { id: "p2", step: "release", text: "From an old step", finished: true },
      ],
    });
  });

  it("has no environments on a board that deploys nowhere", async () => {
    const { read } = await start(card(), { steps: [{ id: "build" }], environments: [] });
    expect(await read()).toMatchObject({ currentStep: "build", environments: [], lastDeployedTo: null, feedback: [] });
  });
});

describe("kanri_record_deployment", () => {
  it("records a deployment now, saves it and returns the environments", async () => {
    const { call } = await start(card({ journey: { position: 3 } }), project);
    const result = await call.ok("kanri_record_deployment", { cardNumber: 7, environment: "e-uat" });
    expect(result).toMatchObject({
      cardNumber: 7,
      environment: { id: "e-uat", name: "UAT", state: "deployed", deployedAt: now.toISOString() },
      previous: { state: "notDeployed", deployedAt: null },
      journey: { lastDeployedTo: "e-uat" },
    });
    // Already on disk when the tool replies
    const [saved] = tauriFile.disk.boards as Board[];
    expect(saved!.columns[0]!.cards[0]!.journey).toMatchObject({ position: 3, steps: { "e-uat": "done" }, releases: { "e-uat": now.toISOString() } });
  });

  it("takes an environment by name, in any case, and the time it was deployed", async () => {
    const { call } = await start(card());
    const at = "2026-12-28T10:30:00+05:30";
    for (const environment of ["production", " Prod ", "PRODUCTION"]) {
      const result = await call.ok("kanri_record_deployment", { cardNumber: 7, environment, deployedAt: at });
      expect(result.environment).toMatchObject({ id: "prod", deployedAt: "2026-12-28T05:00:00.000Z" });
    }
  });

  it("needs no version and keeps the card's version, so other changes still work", async () => {
    const { call } = await start(card());
    const { version } = await call.ok("kanri_get_card", { cardNumber: 7 });
    await call.ok("kanri_record_deployment", { cardNumber: 7, environment: "dev" });
    await call.ok("kanri_update_card", { cardNumber: 7, version, name: "Renamed" });
  });

  it("refuses an environment the board doesn't have, and lists the ones it has", async () => {
    const { call, boards } = await start(card(), project);
    const error = await call.error("kanri_record_deployment", { cardNumber: 7, environment: "stage" });
    expect(error).toContain('"stage"');
    expect(error).toContain("Dev (dev), UAT (e-uat), Production (prod)");
    expect(boards.cardByNumber(7)!.card.journey).toBeUndefined();
  });

  it("says when the board has no environments", async () => {
    const { call } = await start(card(), { steps: [{ id: "build" }], environments: [] });
    expect(await call.error("kanri_record_deployment", { cardNumber: 7, environment: "dev" })).toContain("has no environments");
  });

  it("refuses a time in the future, one before the deployment it has, and an unknown card", async () => {
    const { call, boards } = await start(card({ journey: { steps: { dev: "done" }, releases: { dev: "2026-12-20T09:00:00.000Z" } } }));
    const record = (extra: object) => call.error("kanri_record_deployment", { cardNumber: 7, environment: "dev", ...extra });
    expect(await record({ deployedAt: "2026-12-30T12:00:00Z" })).toContain("future");
    expect(await record({ deployedAt: "2026-12-19T12:00:00Z" })).toContain("2026-12-20T09:00:00.000Z");
    expect(await record({ deployedAt: "yesterday" })).toContain("Invalid input");
    expect(await record({ cardNumber: 99 })).toContain("#99");
    expect(boards.cardByNumber(7)!.card.journey!.releases!.dev).toBe("2026-12-20T09:00:00.000Z");
  });
});
