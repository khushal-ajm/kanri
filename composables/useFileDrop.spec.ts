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

import { expect, it } from "vitest";
import { toCssPoint } from "./useFileDrop";

it("takes positions as given on macOS and Linux, at any display scale", () => {
  expect(toCssPoint({ x: 300, y: 200 }, "macos", 2)).toEqual({ x: 300, y: 200 });
  expect(toCssPoint({ x: 300, y: 200 }, "linux", 1.5)).toEqual({ x: 300, y: 200 });
});

it("scales positions down on Windows, which counts physical pixels", () => {
  expect(toCssPoint({ x: 300, y: 200 }, "windows", 2)).toEqual({ x: 150, y: 100 });
  expect(toCssPoint({ x: 300, y: 200 }, "windows", 1)).toEqual({ x: 300, y: 200 });
});
