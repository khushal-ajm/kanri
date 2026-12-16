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
import { createTag, findMatchingTag } from "./cardTags";

const tags = ["Bug", "Backend", "Design", "design"].map((text) => ({ id: text, text }));

describe("typed tags", () => {
  it("uses a tag with exactly that name", () => {
    expect(findMatchingTag(" design ", tags)?.id).toBe("design");
  });

  it("uses the only tag that starts with the text", () => {
    expect(findMatchingTag("bu", tags)?.id).toBe("Bug");
  });

  it("finds nothing when several tags fit, none do, or nothing was typed", () => {
    for (const text of ["b", "urgent", "  "]) expect(findMatchingTag(text, tags)).toBeNull();
  });

  it("creates a trimmed tag with its own ID", () => {
    const tag = createTag(" urgent ");
    expect(tag.text).toBe("urgent");
    expect(tag.id).not.toBe(createTag("urgent").id);
  });
});
