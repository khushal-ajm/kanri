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
import { contrastRatio } from "./contrast";
import { resolveTokens, tokensToCssVars } from "./themeTokens";
import { dark, light } from "./themes";

const oldDark = { ...dark, bgPrimary: "#111112", accent: "#2150c0" };

describe("resolveTokens", () => {
  it.each(["light", "dark", "catppuccin"])("keeps all %s text readable", (name) => {
    const t = resolveTokens(name, null, true);
    for (const text of [t.text, t.textMid, t.textDim, t.accentInk, t.danger]) {
      for (const surface of [t.background, t.sidebar, t.column, t.card]) {
        expect(contrastRatio(text, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrastRatio(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.accentInk, t.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("ignores a saved palette for built-in themes", () => {
    expect(resolveTokens("dark", oldDark, true).background).toBe("#131318");
  });

  it("follows the system for the auto theme", () => {
    expect(resolveTokens("auto", null, false).background).toBe("#f7f7f9");
    expect(resolveTokens("auto", null, true).background).toBe("#131318");
  });

  it("uses saved colours for a custom theme and repairs weak text", () => {
    const custom = { ...light, bgPrimary: "#ffffff", elevation2: "#eeeeee", textD3: "#dddddd" };
    const t = resolveTokens("custom", custom, true);
    expect(t.background).toBe("#ffffff");
    expect(t.card).toBe("#eeeeee");
    expect(contrastRatio(t.textDim, t.card)).toBeGreaterThanOrEqual(4.5);
  });

  it("falls back to dark for an unknown theme or missing custom colours", () => {
    expect(resolveTokens("nope", null, false).background).toBe("#131318");
    expect(resolveTokens("custom", null, false).background).toBe("#131318");
  });
});

describe("tokensToCssVars", () => {
  it("also fills the variables that older classes use", () => {
    const vars = tokensToCssVars(resolveTokens("light", null, false));
    expect(vars["--surface-card"]).toBe("#ffffff");
    expect(vars["--elevation-2"]).toBe("#ffffff");
    expect(vars["--text-dim-3"]).toBe("#60606f");
  });
});
