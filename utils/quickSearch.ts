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

export interface Match {
  /** Where the found text starts and ends in the name, for highlighting. */
  start: number;
  end: number;
  atWordStart: boolean;
}

const hasOnlyPlainCharacters = (text: string) => /^[ -~\s]*$/.test(text);

/** Lower case without accents. Keeps the position that each character had in the text. */
export const simplify = (text: string): { simple: string; positions?: number[] } => {
  // Most names need no more than this, which keeps searching thousands of cards fast
  if (hasOnlyPlainCharacters(text)) return { simple: text.toLowerCase() };

  let simple = "";
  const positions: number[] = [];
  let position = 0;
  for (const character of text) {
    for (const part of character.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()) {
      // Some characters take two positions, such as emoji
      for (let i = 0; i < part.length; i++) positions.push(position);
      simple += part;
    }
    position += character.length;
  }
  positions.push(position);
  return { simple, positions };
};

/** Finds the text in a name, at the start of a word if possible. Ignores case and accents. */
export const findMatch = (name: string, search: string): Match | null => {
  const query = simplify(search.trim()).simple;
  if (!query) return null;
  const { simple, positions } = simplify(name);

  const first = simple.indexOf(query);
  if (first === -1) return null;

  const startsWord = (index: number) => index === 0 || !/[\p{L}\p{N}]/u.test(simple[index - 1]!);
  let index = first;
  while (index !== -1 && !startsWord(index)) index = simple.indexOf(query, index + 1);

  const atWordStart = index !== -1;
  if (!atWordStart) index = first;
  const end = index + query.length;
  return { start: positions?.[index] ?? index, end: positions?.[end] ?? end, atWordStart };
};

/** The best matches: names with a word that starts with the text, then names that contain it. */
export const quickSearch = <T extends { name: string }>(
  items: T[],
  search: string,
  limit = 5
): (T & { match: Match })[] => {
  const wordStarts: (T & { match: Match })[] = [];
  const others: (T & { match: Match })[] = [];
  for (const item of items) {
    const match = findMatch(item.name, search);
    if (match) (match.atWordStart ? wordStarts : others).push({ ...item, match });
    if (wordStarts.length === limit) break;
  }
  return [...wordStarts, ...others].slice(0, limit);
};
