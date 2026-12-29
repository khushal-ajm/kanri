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

/** "Dec 18, 6:07 PM", with the year only when it is not the current one. */
export const formatDateTime = (date: Date | string, locale: string, now = new Date()): string => {
  const day = new Date(date);
  return day.toLocaleString(toLanguageTag(locale), {
    month: "short",
    day: "numeric",
    year: day.getFullYear() === now.getFullYear() ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

/** A date as the value of a `datetime-local` field, in local time: "2026-12-18T18:07". */
export const toDateTimeInput = (date: Date | string): string => {
  const day = new Date(date);
  const pad = (value: number, length = 2) => String(value).padStart(length, "0");
  const localDay = [pad(day.getFullYear(), 4), pad(day.getMonth() + 1), pad(day.getDate())].join("-");
  return `${localDay}T${pad(day.getHours())}:${pad(day.getMinutes())}`;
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

/** "today", "yesterday", or a date such as "Dec 12". */
export const formatPastDay = (date: Date | string, locale: string, now = new Date()): string => {
  const day = new Date(date);
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, because a day is an hour longer or shorter when the clocks change
  const daysAgo = Math.round((midnight(now) - midnight(day)) / DAY);
  if (daysAgo !== 0 && daysAgo !== 1) return formatDueDate(day, locale, now);
  return new Intl.RelativeTimeFormat(toLanguageTag(locale), { numeric: "auto" }).format(-daysAgo, "day");
};

export const isOverdue = (date: Date | string, now = new Date()): boolean =>
  new Date(date).getTime() <= now.getTime();
