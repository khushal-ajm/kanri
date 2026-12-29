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
import { formatCountdown, formatDateTime, formatDueDate, formatPastDay, isOverdue, toDateTimeInput } from "./dueDate";

const now = new Date(2026, 11, 16, 12, 0);

describe("due dates", () => {
  it("shows the year only when it is not this year", () => {
    expect(formatDueDate(new Date(2026, 11, 18), "en", now)).toBe("Dec 18");
    expect(formatDueDate(new Date(2027, 0, 2), "en", now)).toBe("Jan 2, 2027");
  });

  it("accepts saved strings and the app's locale names", () => {
    expect(formatDueDate(new Date(2026, 11, 18).toISOString(), "pt_BR", now)).toContain("18");
  });

  it("counts down and up", () => {
    expect(formatCountdown(new Date(2026, 11, 18, 12), "en", now)).toBe("in 2 days");
    expect(formatCountdown(new Date(2026, 11, 16, 9), "en", now)).toBe("3 hours ago");
    expect(formatCountdown(new Date(2026, 11, 16, 12, 5), "en", now)).toBe("in 5 minutes");
  });

  it("names today and yesterday by calendar day, not by hours", () => {
    expect(formatPastDay(new Date(2026, 11, 16, 0, 5), "en", now)).toBe("today");
    expect(formatPastDay(new Date(2026, 11, 15, 23, 55), "en", now)).toBe("yesterday");
    expect(formatPastDay(new Date(2026, 11, 12), "en", now)).toBe("Dec 12");
  });

  it("shows the time with a date, and the year only when it is not this year", () => {
    // Some versions of ICU put a narrow space before PM
    const format = (date: Date) => formatDateTime(date, "en", now).replace(/\s/g, " ");
    expect(format(new Date(2026, 11, 12, 18, 7))).toBe("Dec 12, 6:07 PM");
    expect(format(new Date(2025, 11, 12, 9, 5))).toBe("Dec 12, 2025, 9:05 AM");
  });

  it("fills a date and time field in local time", () => {
    const date = new Date(2026, 1, 3, 9, 5);
    expect(toDateTimeInput(date.toISOString())).toBe("2026-02-03T09:05");
    expect(new Date(toDateTimeInput(date))).toEqual(date);
  });

  it("knows what is overdue", () => {
    expect(isOverdue(new Date(2026, 11, 16, 11), now)).toBe(true);
    expect(isOverdue(new Date(2026, 11, 16, 13), now)).toBe(false);
  });
});
