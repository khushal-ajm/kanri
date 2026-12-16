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

import type { Theme } from "@/types/kanban-types";

export const light: Theme = {
  accent: "#4f46e5",
  accentDarker: "#4338ca",
  bgPrimary: "#f7f7f9",
  elevation1: "#ebebf0",
  elevation2: "#ffffff",
  elevation3: "#dcdce4",
  text: "#1b1b23",
  textButtons: "#ffffff",
  textD1: "#474755",
  textD2: "#474755",
  textD3: "#60606f",
  textD4: "#60606f",
} as const;

export const dark: Theme = {
  accent: "#6158ec",
  accentDarker: "#5048d8",
  bgPrimary: "#131318",
  elevation1: "#1d1d25",
  elevation2: "#292933",
  elevation3: "#363643",
  text: "#f1f1f6",
  textButtons: "#ffffff",
  textD1: "#c5c5d1",
  textD2: "#c5c5d1",
  textD3: "#a0a0b0",
  textD4: "#a0a0b0",
} as const;

export const catppuccin: Theme = {
  accent: "#f28fad",
  accentDarker: "#e07d9b",
  bgPrimary: "#1e1e2e",
  elevation1: "#252537",
  elevation2: "#313244",
  elevation3: "#45475a",
  text: "#f4f4f5",
  textButtons: "#1a1826",
  textD1: "#d4d4d8",
  textD2: "#d4d4d8",
  textD3: "#acacbc",
  textD4: "#acacbc",
} as const;

export default {
  catppuccin,
  dark,
  light,
};
