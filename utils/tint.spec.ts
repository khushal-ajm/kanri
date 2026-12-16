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
import type { Theme } from "@/types/kanban-types";
import { contrastRatio } from "./contrast";
import { CARD_COLORS, cardColors, savedColorToHex, tagColors } from "./tint";
import { resolveTokens } from "./themeTokens";
import { dark, light } from "./themes";

const steps = ["00", "33", "66", "99", "cc", "ff"];
const everyColor = [
  ...Object.keys(CARD_COLORS),
  ...steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`))),
];

const greyTheme = { ...dark, elevation2: "#777777", text: "#808080" } as Theme;
const themes = {
  light: resolveTokens("light", null, false),
  dark: resolveTokens("dark", null, false),
  catppuccin: resolveTokens("catppuccin", null, false),
  "a mid-grey custom theme": resolveTokens("custom", greyTheme, false),
};

describe.each(Object.entries(themes))("tints in %s", (_, theme) => {
  it("keeps text readable on every card colour", () => {
    for (const color of [undefined, ...everyColor]) {
      const { background, text, textMid } = cardColors(color, theme);
      expect(contrastRatio(text, background), `text on ${color}`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textMid, background), `details on ${color}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps text readable on every tag colour", () => {
    for (const card of [undefined, ...Object.keys(CARD_COLORS)]) {
      const surface = cardColors(card, theme).background;
      for (const color of [null, ...everyColor]) {
        const { background, text } = tagColors(color, theme, surface);
        expect(contrastRatio(text, background), `tag ${color} on ${card}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("saved colours", () => {
  it("uses the theme's own card colour for cards without one", () => {
    for (const color of [undefined, "", "bg-elevation-2", "nonsense"]) {
      expect(cardColors(color, themes.light).background).toBe(light.elevation2);
    }
  });

  it("reads class names and hex values", () => {
    expect(savedColorToHex("bg-red-600")).toBe("#dc2626");
    expect(savedColorToHex("#abc")).toBe("#aabbcc");
    expect(savedColorToHex("#12345")).toBeNull();
  });

  it("keeps a tag visible on a card of the same colour", () => {
    for (const theme of [themes.light, themes.dark, themes.catppuccin]) {
      const surface = cardColors("bg-red-600", theme).background;
      expect(contrastRatio(tagColors("#dc2626", theme, surface).background, surface)).toBeGreaterThan(1.15);
    }
  });

  it("keeps a tag's colour the same on cards of other colours", () => {
    const yellow = cardColors("bg-yellow-600", themes.dark).background;
    expect(tagColors("#2563eb", themes.dark, yellow)).toEqual(tagColors("#2563eb", themes.dark));
  });

  it("is a soft tint, not the solid colour", () => {
    expect(cardColors("bg-red-600", themes.light).background).toBe("#f9dcdc");
  });
});
