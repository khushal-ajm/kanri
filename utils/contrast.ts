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

const channels = (hex: string): [number, number, number] => {
  const short = /^#?([a-f\d])([a-f\d])([a-f\d])$/i.exec(hex);
  const full = short ? short.slice(1).map((c) => c + c).join("") : hex.replace("#", "");
  const value = Number.parseInt(full.slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast ratio between two hex colours, from 1 to 21. */
export const contrastRatio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** True when two colours are hard to tell apart side by side. */
export const looksAlike = (a: string, b: string): boolean => {
  const other = channels(b);
  return channels(a).reduce((sum, c, i) => sum + Math.abs(c - other[i]!), 0) < 48;
};

/** Mixes `amount` (0 to 1) of `color` into `base`. */
export const mixHex = (color: string, base: string, amount: number): string => {
  const from = channels(color);
  const to = channels(base);
  return (
    "#" +
    from
      .map((c, i) => Math.round(c * amount + to[i]! * (1 - amount)))
      .map((c) => c.toString(16).padStart(2, "0"))
      .join("")
  );
};

export const isLightColor = (hex: string): boolean =>
  contrastRatio(hex, "#000000") > contrastRatio(hex, "#ffffff");

/**
 * Moves `color` towards `target` until it is readable on every background.
 * Returns `target` when nothing in between is readable.
 */
export const ensureReadable = (
  color: string,
  target: string,
  backgrounds: string[],
  minimum = 4.5
): string => {
  for (let step = 0; step < 10; step++) {
    const candidate = mixHex(target, color, step / 10);
    if (backgrounds.every((bg) => contrastRatio(candidate, bg) >= minimum)) {
      return candidate;
    }
  }
  return target;
};
