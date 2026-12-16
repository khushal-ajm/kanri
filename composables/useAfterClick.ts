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

/**
 * Closing a field can move what is below it. When that happens because the user
 * pressed the mouse on something else, the click would miss its target.
 *
 * `afterClick(run)` waits for such a click to finish, and runs at once otherwise.
 */
export const useAfterClick = () => {
  const root = getCurrentInstance();
  let pressed: Element | null = null;
  let waiting: (() => void) | null = null;

  const finish = () => {
    const run = waiting;
    waiting = null;
    run?.();
  };

  useEventListener(document, "pointerdown", (e) => (pressed = e.target as Element), { capture: true });
  useEventListener(
    document,
    ["pointerup", "pointercancel"],
    () => {
      pressed = null;
      // The click event follows this one
      setTimeout(finish);
    },
    { capture: true }
  );
  // The click may have closed the dialog
  onBeforeUnmount(finish);

  return (run: () => void) => {
    const element = root?.proxy?.$el as Node | undefined;
    const dialog = (element instanceof Element ? element : element?.parentElement)?.closest("[role=dialog]");
    if (pressed && dialog?.contains(pressed)) waiting = run;
    else run();
  };
};
