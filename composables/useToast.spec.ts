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

import { beforeEach, expect, it, vi } from "vitest";

const undo = { label: "Undo", run: () => {} };
let toasts: ReturnType<typeof import("./useToast").useToast>;
const shown = () => toasts.toast.value?.message;

beforeEach(async () => {
  vi.resetModules(); // the current message is shared by the whole app
  toasts = (await import("./useToast")).useToast();
});

it("shows a later message at once when no Undo is on offer", () => {
  toasts.showLater("Attached a.log");
  expect(shown()).toBe("Attached a.log");
  toasts.show("Renamed");
  toasts.showLater("Attached b.log");
  expect(shown()).toBe("Attached b.log");
});

it("keeps later messages until the Undo goes away, in order", () => {
  toasts.show("Removed a.log", undo);
  toasts.showLater("One");
  toasts.showLater("Two");
  expect(shown()).toBe("Removed a.log");
  toasts.dismiss();
  expect(shown()).toBe("One");
  toasts.dismiss();
  expect(shown()).toBe("Two");
  toasts.dismiss();
  expect(shown()).toBeUndefined();
});

it("doesn't lose a waiting message to one shown directly", () => {
  toasts.show("Removed a.log", undo);
  toasts.showLater("One");
  toasts.show("Couldn't be opened");
  expect(shown()).toBe("Couldn't be opened");
  toasts.showLater("Two");
  expect(shown()).toBe("Couldn't be opened");
  toasts.dismiss();
  expect(shown()).toBe("One");
  toasts.dismiss();
  expect(shown()).toBe("Two");
});

it("keeps a waiting message brief while more wait behind it", () => {
  toasts.show("Removed a.log", undo);
  expect(toasts.toast.value?.isBrief).toBeFalsy();
  toasts.showLater("One");
  toasts.showLater("Two");
  toasts.dismiss();
  expect(toasts.toast.value).toMatchObject({ message: "One", isBrief: true });
  toasts.dismiss();
  expect(toasts.toast.value).toMatchObject({ message: "Two", isBrief: false });
});
