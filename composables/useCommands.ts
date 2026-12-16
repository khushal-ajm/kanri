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

import type { Component } from "vue";

export interface Command {
  id: string;
  name: string;
  icon: Component;
  run: () => void;
}

const sources = shallowRef<(() => Command[])[]>([]);

/** Every action that can be used now. */
export const commands = computed(() => sources.value.flatMap((source) => source()));

/**
 * Offers actions in the quick switcher for as long as the component is mounted.
 * Those of a page come before the ones that are `everywhere`.
 */
export const useCommands = (source: () => Command[], { everywhere = false } = {}) => {
  onMounted(() => {
    sources.value = everywhere ? [...sources.value, source] : [source, ...sources.value];
  });
  onBeforeUnmount(() => (sources.value = sources.value.filter((other) => other !== source)));
};
