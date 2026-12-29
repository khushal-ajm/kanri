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
import type { Column } from "@/types/kanban-types";
import { columnsAsSteps, environmentId, withEnvironments } from "./journeySetup";

const columns = (...titles: string[]): Column[] => titles.map((title) => ({ id: title, title, cards: [] }));
const setup = (...titles: string[]) => {
  const { steps, columns: places } = columnsAsSteps(columns(...titles), []);
  const names = new Map(steps.map(({ id, name }) => [id, name]));
  return Object.fromEntries(Object.entries(places).map(([column, step]) => [column, names.get(step!) ?? step]));
};

describe("columnsAsSteps", () => {
  it("makes each working column a step, between the backlog and the finished column", () => {
    expect(setup("Ideas", "Outline", "In review", "Published")).toEqual({ Ideas: "none", Outline: "Outline", "In review": "In review", Published: "finished" });
    expect(setup("Offen", "In Arbeit", "Erledigt")).toEqual({ Offen: "none", "In Arbeit": "In Arbeit", Erledigt: "finished" });
  });

  it("goes by the names it knows, such as Done before Closed", () => {
    expect(setup("Backlog", "Todo", "Doing", "Done", "Closed")).toEqual({ Backlog: "none", Todo: "none", Doing: "Doing", Done: "finished", Closed: "none" });
  });

  it("does not take a last column for finished when its name says otherwise", () => {
    expect(setup("Backlog", "In progress")).toEqual({ Backlog: "none", "In progress": "In progress" });
  });

  it("still gives a small board a step", () => {
    expect(setup("Doing", "Done")).toEqual({ Doing: "Doing", Done: "finished" });
    expect(columnsAsSteps(columns("Backlog", "Done"), []).steps.length).toBe(1);
  });

  it("ends with the release step when the board has environments", () => {
    expect(columnsAsSteps(columns("Todo", "Doing", "Done"), [{ id: "dev" }]).steps.map(({ id }) => id).at(-1)).toBe("release");
  });
});

describe("withEnvironments", () => {
  it("adds the release step before Confirm with the first environment, and removes it with the last", () => {
    const steps = [{ id: "build" }, { id: "confirm" }];
    const released = withEnvironments(steps, [{ id: "dev" }]);
    expect(released.map(({ id }) => id)).toEqual(["build", "release", "confirm"]);
    expect(withEnvironments(released, [{ id: "dev" }, { id: "prod" }])).toEqual(released);
    expect(withEnvironments(released, [])).toEqual(steps);
  });
});

describe("environmentId", () => {
  it("is the same for the same environment on every board, so a moved card keeps its releases", () => {
    expect([environmentId("Staging", []), environmentId("Production", []), environmentId("UAT", [])]).toEqual(["stage", "prod", "uat"]);
  });

  it("never repeats one in use, or the ID of a step", () => {
    expect(environmentId("Dev", ["dev"])).not.toBe("dev");
    expect(environmentId("Build", [])).not.toBe("build");
  });
});
