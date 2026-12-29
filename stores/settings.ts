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

import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { deleteAllAttachments } from "@/utils/attachmentFiles";

export const useSettingsStore = defineStore("settings", {
  state: () => {
    /* Start page settings */
  const boardSortingOption = ref<"alphabetical" | "lastEdited" | "createdAt">("createdAt");
  const reverseSorting = ref(false);

    /* Overall app settings */
    const locale = ref("en");
    const animationsEnabled = ref(true);
    const autostartEnabled = ref(false);
    const disableSpellcheck = ref(false);
    const sidebarCollapsed = ref(false);

    /* Global board settings */
    const columnZoomLevel = ref(0);
    const addToTopOfColumnButtonEnabled = ref(false);
    const displayColumnCardCountEnabled = ref(true);
    const defaultRelativeDueDatesEnabled = ref(false);

    /* Lets AI coding agents reach the boards while Kanri is open. Off until the user switches it on. */
    const agentAccessEnabled = ref(false);

    return {
  locale,
  animationsEnabled,
  autostartEnabled,
  disableSpellcheck,
  sidebarCollapsed,

  columnZoomLevel,
  addToTopOfColumnButtonEnabled,
  displayColumnCardCountEnabled,
  defaultRelativeDueDatesEnabled,

  agentAccessEnabled,

  boardSortingOption,
  reverseSorting,
    }
  },

  actions: {
    async loadSettings() {
      const store = useTauriStore().store;

      const localeSaved: string = await store.get("locale") ?? "en";
      const animationsEnabledSaved: boolean = await store.get("animationsEnabled") ?? true;

      const disableSpellcheckSaved: boolean = await store.get("disableSpellcheck") ?? false;
      const sidebarCollapsedSaved: boolean = await store.get("sidebarCollapsed") ?? false;

      const columnZoomLevelSaved: number = await store.get("columnZoomLevel") ?? 0;
      const addToTopOfColumnButtonEnabledSaved: boolean = await store.get("addToTopOfColumnButtonEnabled") ?? false;
      const displayColumnCardCountEnabledSaved: boolean = await store.get("displayColumnCardCountEnabled") ?? true;
      const defaultRelativeDueDatesEnabledSaved: boolean = await store.get("defaultRelativeDueDatesEnabled") ?? false;

      const agentAccessEnabledSaved: boolean = await store.get("agentAccessEnabled") ?? false;

      const boardSortingOptionSaved: string = (await store.get("boardSortingOption")) ?? "createdAt";
      const reverseSortingSavedRaw: unknown = await store.get("reverseSorting");
      const reverseSortingSaved: boolean = typeof reverseSortingSavedRaw === "boolean"
        ? reverseSortingSavedRaw
        : false;

      this.locale = localeSaved;
      this.animationsEnabled = animationsEnabledSaved;
      this.disableSpellcheck = disableSpellcheckSaved;
      this.sidebarCollapsed = sidebarCollapsedSaved;
      this.columnZoomLevel = columnZoomLevelSaved;
      this.addToTopOfColumnButtonEnabled = addToTopOfColumnButtonEnabledSaved;
      this.displayColumnCardCountEnabled = displayColumnCardCountEnabledSaved;
      this.defaultRelativeDueDatesEnabled = defaultRelativeDueDatesEnabledSaved;
      this.agentAccessEnabled = agentAccessEnabledSaved;
      this.boardSortingOption =
        boardSortingOptionSaved === "alphabetical" ||
        boardSortingOptionSaved === "lastEdited" ||
        boardSortingOptionSaved === "createdAt"
          ? boardSortingOptionSaved
          : "createdAt";
      this.reverseSorting = reverseSortingSaved;

      // Last, because this asks the system and can fail when the saved settings are fine
      this.autostartEnabled = await isEnabled() ?? false;
    },

    async deleteAllData() {
      const store = useTauriStore().store;
      await store.reset();
      // Defaults that fail to load must not stop the rest: the page still has to reload
      await this.loadSettings().catch((error) => console.error("Failed to load settings after deleting data:", error));
      // Last, and never fatal: the page must still reload, or the boards in memory could be saved back
      await deleteAllAttachments().catch((error) => console.error("Failed to delete attachments:", error));
    },

    async setLocale(locale: string) {
      this.locale = locale;
      await useTauriStore().store.set("locale", locale);
    },

    async setAnimationsEnabled(value: boolean) {
      this.animationsEnabled = value;
      await useTauriStore().store.set("animationsEnabled", value);
    },

    async setAutostartEnabled(value: boolean) {
      this.autostartEnabled = value;

      // set using tauri plugin, not saving in store
      if (value) await enable();
      else await disable();
    },

    async setDisableSpellcheck(value: boolean) {
      this.disableSpellcheck = value;
      await useTauriStore().store.set("disableSpellcheck", value);
    },

    async setSidebarCollapsed(value: boolean) {
      this.sidebarCollapsed = value;
      await useTauriStore().store.set("sidebarCollapsed", value);
    },

    async setColumnZoomLevel(value: number) {
      this.columnZoomLevel = value;
      await useTauriStore().store.set("columnZoomLevel", value);
    },

    async setAddToTopOfColumnButtonEnabled(value: boolean) {
      this.addToTopOfColumnButtonEnabled = value;
      await useTauriStore().store.set("addToTopOfColumnButtonEnabled", value);
    },
    
    async setDisplayColumnCardCountEnabled(value: boolean) {
      this.displayColumnCardCountEnabled = value;
      await useTauriStore().store.set("displayColumnCardCountEnabled", value);
    },

    async setDefaultRelativeDueDatesEnabled(value: boolean) {
      this.defaultRelativeDueDatesEnabled = value;
      await useTauriStore().store.set("defaultRelativeDueDatesEnabled", value);
    },

    async setAgentAccessEnabled(value: boolean) {
      this.agentAccessEnabled = value;
      await useTauriStore().store.set("agentAccessEnabled", value);
    },

    async setBoardSortingOption(option: "alphabetical" | "lastEdited" | "createdAt") {
      this.boardSortingOption = option;
      await useTauriStore().store.set("boardSortingOption", option);
    },

    async setReverseSorting(value: boolean) {
      this.reverseSorting = value;
      await useTauriStore().store.set("reverseSorting", value);
    }
  }
});
