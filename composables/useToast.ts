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

import { readonly, ref } from "vue";

export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
  /** Shown for less time, as more messages wait behind it. */
  isBrief?: boolean;
}

const current = ref<Toast | null>(null);
let lastId = 0;
/** Messages held back while a toast offers Undo. */
const waiting: string[] = [];

/**
 * One short message at the bottom of the window. `show` is for the answer to something the user
 * just did, and replaces the current one. `showLater` is for news from work in the background:
 * it waits while the current one offers Undo, which can be the only way back.
 */
export const useToast = () => {
  const show = (message: string, action?: Toast["action"]) => {
    current.value = { id: ++lastId, message, action };
  };

  const showLater = (message: string) => {
    if (current.value?.action || waiting.length > 0) waiting.push(message);
    else show(message);
  };

  const dismiss = () => {
    current.value = null;
    const next = waiting.shift();
    if (next !== undefined) current.value = { id: ++lastId, message: next, isBrief: waiting.length > 0 };
  };

  return { toast: readonly(current), show, showLater, dismiss };
};
