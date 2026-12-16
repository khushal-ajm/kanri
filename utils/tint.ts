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

import { contrastRatio, ensureReadable, isLightColor, looksAlike, mixHex } from "./contrast";
import type { ThemeTokens } from "./themeTokens";

/** Cards save preset colours as Tailwind class names. These are the same colours as hex. */
export const CARD_COLORS: Record<string, string> = {
  "bg-pink-600": "#db2777",
  "bg-red-600": "#dc2626",
  "bg-orange-600": "#ea580c",
  "bg-yellow-600": "#ca8a04",
  "bg-green-600": "#16a34a",
  "bg-teal-600": "#0d9488",
  "bg-blue-600": "#2563eb",
  "bg-purple-600": "#9333ea",
};

const READABLE = 4.5;

/** Turns a saved colour into hex, or null when the card or tag has no colour of its own. */
export const savedColorToHex = (color: string | null | undefined): string | null => {
  if (!color) return null;
  if (CARD_COLORS[color]) return CARD_COLORS[color];
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) return "#" + [...color.slice(1)].map((c) => c + c).join("");
  return null;
};

const blackOrWhite = (background: string) => (isLightColor(background) ? "#000000" : "#ffffff");

export interface CardColors {
  background: string;
  text: string;
  textMid: string;
}

/** Mixes the card's colour softly into the theme's card colour, keeping its text readable. */
export const cardColors = (color: string | null | undefined, theme: ThemeTokens): CardColors => {
  const hex = savedColorToHex(color);
  const isReadable = (background: string) =>
    [theme.text, theme.textMid].every((text) => contrastRatio(text, background) >= READABLE);

  let background = theme.card;
  if (hex) {
    const strongest = isLightColor(theme.background) ? 16 : 28;
    for (let percent = strongest; percent > 0; percent -= 2) {
      background = mixHex(hex, theme.card, percent / 100);
      if (isReadable(background)) break;
    }
  }

  if (isReadable(background)) return { background, text: theme.text, textMid: theme.textMid };
  const text = blackOrWhite(background);
  return { background, text, textMid: text };
};

export interface TagColors {
  background: string;
  text: string;
}

/**
 * A tag looks the same on every card, except where it would blend into `surface`,
 * such as a red tag on a red card. There it is mixed into that colour instead.
 */
export const tagColors = (
  color: string | null | undefined,
  theme: ThemeTokens,
  surface = theme.card
): TagColors => {
  const hex = savedColorToHex(color) ?? theme.textDim;
  const amount = isLightColor(theme.background) ? 0.18 : 0.3;
  let background = mixHex(hex, theme.card, amount);
  if (looksAlike(background, surface)) background = mixHex(hex, surface, amount);
  const text = ensureReadable(mixHex(hex, theme.text, 0.5), theme.text, [background], READABLE);
  return {
    background,
    text: contrastRatio(text, background) >= READABLE ? text : blackOrWhite(background),
  };
};
