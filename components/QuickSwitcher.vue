<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gitoak -->
<!-- -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->
<!--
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
along with this program.  If not, see <https://www.gnu.org/licenses/>. -->

<template>
  <Modal
    :open="showQuickSwitcher"
    :label="$t('components.quickSwitcher.title')"
    panel-class="quick-switcher"
    @closeModal="showQuickSwitcher = false"
  >
    <template #content>
      <QuickSwitcherSearch @choose="choose" />
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { isMac } from "@/utils/platform";
import { PhArrowsLeftRight, PhGearSix, PhHouse, PhPath, PhPlus, PhQuestion, PhSidebarSimple } from "@phosphor-icons/vue";

const { t } = useI18n();
const router = useRouter();
const settings = useSettingsStore();
const { showNewBoardModal, showQuickSwitcher, showSidebarHelpModal } = storeToRefs(useLayoutStore());
const { openModals } = useModalStack();

// The sidebar is always collapsed in a narrow window
const isNarrow = useMediaQuery("(max-width: 899px)");

useCommands(() => [
  { id: "new-board", name: t("components.sidebar.newBoard"), icon: PhPlus, run: () => (showNewBoardModal.value = true) },
  { id: "home", name: t("components.sidebar.home"), icon: PhHouse, run: () => router.push("/") },
  { id: "journey", name: t("pages.journey.heading"), icon: PhPath, run: () => router.push("/journey") },
  { id: "settings", name: t("components.sidebar.settings"), icon: PhGearSix, run: () => router.push("/settings") },
  { id: "import", name: t("components.sidebar.importExport"), icon: PhArrowsLeftRight, run: () => router.push("/import") },
  { id: "help", name: t("components.sidebar.help"), icon: PhQuestion, run: () => (showSidebarHelpModal.value = true) },
  ...(isNarrow.value
    ? []
    : [
        {
          id: "sidebar",
          name: t(settings.sidebarCollapsed ? "components.sidebar.expand" : "components.sidebar.collapse"),
          icon: PhSidebarSimple,
          run: () => settings.setSidebarCollapsed(!settings.sidebarCollapsed),
        },
      ]),
], { everywhere: true });

// Close first, so what opens next is never on top of the switcher
const choose = async (run: () => void) => {
  showQuickSwitcher.value = false;
  await nextTick();
  run();
};

const mac = isMac();
useEventListener(document, "keydown", (e: KeyboardEvent) => {
  const modifier = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!modifier || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
  e.preventDefault();

  if (showQuickSwitcher.value) showQuickSwitcher.value = false;
  // Not over another dialog, or over an open menu, which blocks the rest of the window
  else if (openModals.value.length === 0 && !document.querySelector("[role=menu]")) {
    showQuickSwitcher.value = true;
  }
});
</script>

<style>
.quick-switcher {
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  width: 620px;
  max-width: 100%;
  max-height: min(560px, calc(100% - 80px));
  margin-top: 80px;
  background-color: var(--surface-card);
}
</style>
