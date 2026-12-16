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

import type { Theme } from "@/types/kanban-types";
import { ensureReadable, isLightColor, mixHex } from "./contrast";

export interface ThemeTokens {
  background: string;
  sidebar: string;
  column: string;
  card: string;
  border: string;
  hover: string;
  text: string;
  textMid: string;
  textDim: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentInk: string;
  onAccent: string;
  danger: string;
}

const light: ThemeTokens = {
  background: "#f7f7f9",
  sidebar: "#f0f0f4",
  column: "#ebebf0",
  card: "#ffffff",
  border: "#dcdce4",
  hover: "#e4e4eb",
  text: "#1b1b23",
  textMid: "#474755",
  textDim: "#60606f",
  accent: "#4f46e5",
  accentHover: "#4338ca",
  accentSoft: "#e3e2fb",
  accentInk: "#4036c4",
  onAccent: "#ffffff",
  danger: "#a81f1b",
};

const dark: ThemeTokens = {
  background: "#131318",
  sidebar: "#18181f",
  column: "#1d1d25",
  card: "#292933",
  border: "#363643",
  hover: "#2a2a35",
  text: "#f1f1f6",
  textMid: "#c5c5d1",
  textDim: "#a0a0b0",
  accent: "#6158ec",
  accentHover: "#5048d8",
  accentSoft: "#2d2b58",
  accentInk: "#bbb6ff",
  onAccent: "#ffffff",
  danger: "#ffaaa3",
};

const catppuccin: ThemeTokens = {
  background: "#1e1e2e",
  sidebar: "#181825",
  column: "#252537",
  card: "#313244",
  border: "#45475a",
  hover: "#363850",
  text: "#f4f4f5",
  textMid: "#d4d4d8",
  textDim: "#acacbc",
  accent: "#f28fad",
  accentHover: "#e07d9b",
  accentSoft: "#452f42",
  accentInk: "#f7b3c7",
  onAccent: "#1a1826",
  danger: "#ffaaa3",
};

const fromCustomTheme = (theme: Theme): ThemeTokens => {
  const surfaces = [theme.bgPrimary, theme.elevation1, theme.elevation2];
  const accentSoft = mixHex(theme.accent, theme.bgPrimary, 0.18);

  return {
    background: theme.bgPrimary,
    sidebar: mixHex(theme.elevation1, theme.bgPrimary, 0.5),
    column: theme.elevation1,
    card: theme.elevation2,
    border: theme.elevation3,
    hover: theme.elevation2,
    text: theme.text,
    textMid: ensureReadable(theme.textD2, theme.text, surfaces),
    textDim: ensureReadable(theme.textD3, theme.text, surfaces),
    accent: theme.accent,
    accentHover: theme.accentDarker,
    accentSoft,
    accentInk: ensureReadable(theme.accent, theme.text, [...surfaces, accentSoft]),
    onAccent: theme.textButtons,
    danger: isLightColor(theme.bgPrimary) ? light.danger : dark.danger,
  };
};

/**
 * Built-in themes always come from code. The palette saved on disk may be from
 * an older version, so it is only used for custom themes.
 */
export const resolveTokens = (
  themeName: string,
  savedColors: Theme | null,
  systemPrefersDark: boolean
): ThemeTokens => {
  if (themeName === "auto") return systemPrefersDark ? dark : light;
  if (themeName === "light") return light;
  if (themeName === "catppuccin") return catppuccin;
  if (themeName === "custom" && savedColors) return fromCustomTheme(savedColors);
  return dark;
};

export const tokensToCssVars = (t: ThemeTokens): Record<string, string> => ({
  // Lists that open from native select boxes follow this
  "color-scheme": isLightColor(t.background) ? "light" : "dark",
  "--bg-primary": t.background,
  "--surface-sidebar": t.sidebar,
  "--surface-column": t.column,
  "--surface-card": t.card,
  "--surface-hover": t.hover,
  "--border": t.border,
  "--text": t.text,
  "--text-mid": t.textMid,
  "--text-dim": t.textDim,
  "--accent": t.accent,
  "--accent-soft": t.accentSoft,
  "--accent-ink": t.accentInk,
  "--on-accent": t.onAccent,
  "--danger": t.danger,
  // Menus sit on the card colour, where the hover colour would be hard to see
  "--menu-hover": mixHex(t.text, t.card, 0.08),
  "--shadow-card": isLightColor(t.background)
    ? "0 1px 2px rgb(27 27 35 / 9%)"
    : "0 1px 2px rgb(0 0 0 / 35%)",
  "--shadow-popup": isLightColor(t.background)
    ? "0 16px 44px rgb(27 27 35 / 20%), 0 2px 6px rgb(27 27 35 / 8%)"
    : "0 16px 44px rgb(0 0 0 / 55%)",

  // Names used by classes that later phases replace
  "--accent-darker": t.accentHover,
  "--logo-accent": t.accent,
  "--elevation-1": t.column,
  "--elevation-2": t.card,
  "--elevation-3": t.border,
  "--text-buttons": t.onAccent,
  "--text-dim-1": t.textMid,
  "--text-dim-2": t.textMid,
  "--text-dim-3": t.textDim,
  "--text-dim-4": t.textDim,
});
