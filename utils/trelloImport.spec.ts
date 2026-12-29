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

import { expect, it } from "vitest";
import { kanriBoardSchema, trelloJsonSchema } from "@/types/json-schemas";
import { trelloLinks } from "./trelloImport";

/** A card as Atlassian documents it, with only the attachment fields Kanri reads and a few it ignores. */
const trello = (attachments: unknown) => ({
  cards: [{ labels: [], due: null, closed: false, desc: "", id: "card", idChecklists: [], idList: "list", name: "Card", attachments }],
  checklists: [],
  labels: [],
  lists: [{ closed: false, id: "list", name: "Todo" }],
  name: "Board",
});
const linksOf = (attachments: unknown) => trelloLinks(trelloJsonSchema.parse(trello(attachments)).cards[0]!.attachments);

const upload = { id: "5f0", bytes: 4, date: "2026-12-01T09:00:00.000Z", isUpload: true, mimeType: "image/png", name: "shot.png", url: "https://trello.com/1/cards/card/attachments/5f0/download/shot.png" };
const link = { id: "5f1", bytes: null, date: "2026-12-02T09:00:00.000Z", isUpload: false, mimeType: "", name: "", url: "https://example.com/plan" };

it("brings uploads and links in as links that import accepts", () => {
  const attachments = linksOf([upload, link]);
  expect(attachments).toEqual([
    { id: expect.any(String), kind: "link", name: "shot.png", url: upload.url, addedBy: "user", createdAt: upload.date },
    { id: expect.any(String), kind: "link", name: link.url, url: link.url, addedBy: "user", createdAt: link.date },
  ]);
  const board = kanriBoardSchema.parse({ id: "b", title: "B", columns: [{ id: "c", title: "C", cards: [{ name: "Card", attachments }] }] });
  expect(board.columns[0]!.cards[0]!.attachments).toEqual(attachments);
});

it("loses only the links it can't use, and never the card", () => {
  expect(linksOf("nonsense")).toEqual([]);
  expect(linksOf(null)).toEqual([]);
  expect(linksOf(undefined)).toEqual([]);
  expect(linksOf([null, 3, { url: 1 }, { ...link, url: "javascript:alert(1)" }, link])).toHaveLength(1);
});
