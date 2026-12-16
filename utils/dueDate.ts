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

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const toLanguageTag = (locale: string) => locale.replace("_", "-");

/** "Dec 18", with the year only when it is not the current one. */
export const formatDueDate = (date: Date | string, locale: string, now = new Date()): string => {
  const due = new Date(date);
  return due.toLocaleDateString(toLanguageTag(locale), {
    month: "short",
    day: "numeric",
    year: due.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
};

/** "in 2 days" or "3 hours ago". */
export const formatCountdown = (date: Date | string, locale: string, now = new Date()): string => {
  const difference = new Date(date).getTime() - now.getTime();
  const format = new Intl.RelativeTimeFormat(toLanguageTag(locale), { numeric: "always" });
  const distance = Math.abs(difference);

  if (distance >= DAY) return format.format(Math.round(difference / DAY), "day");
  if (distance >= HOUR) return format.format(Math.trunc(difference / HOUR), "hour");
  return format.format(Math.trunc(difference / MINUTE), "minute");
};

export const isOverdue = (date: Date | string, now = new Date()): boolean =>
  new Date(date).getTime() <= now.getTime();
