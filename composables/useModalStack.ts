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

const openModals = ref<symbol[]>([]);
// Not `defaultPrevented`, which editors set for Esc themselves
const claimed = new WeakSet<Event>();

/** Tracks which dialogs are open so only the topmost one reacts to the keyboard. */
export function useModalStack() {
  const id = Symbol("modal");

  const remove = () => {
    openModals.value = openModals.value.filter((other) => other !== id);
  };
  const add = () => {
    remove();
    openModals.value.push(id);
  };
  const isTopmost = () => openModals.value.at(-1) === id;

  /**
   * Takes a key press for one dialog only. The stack can change before the next dialog's
   * listener runs, which would otherwise take itself for the topmost and close too.
   */
  const claim = (event: Event) => {
    if (claimed.has(event)) return false;
    claimed.add(event);
    return true;
  };

  return { add, remove, isTopmost, claim, openModals: readonly(openModals) };
}
