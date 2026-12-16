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
import { kanriBoardSchema } from "./json-schemas";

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

  it("accepts cards without them, or with values it does not know", () => {
    for (const card of [{}, { type: "epic", priority: 7 }, { type: null, priority: null }]) {
      const imported = importCard(card);
      expect([imported.name, imported.type, imported.priority]).toEqual(["Card", undefined, undefined]);
    }
  });
});
