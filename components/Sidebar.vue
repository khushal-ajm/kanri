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
  <nav
    class="sidebar"
    :class="{ 'is-collapsed': collapsed }"
    :aria-label="$t('components.sidebar.label')"
  >
    <Teleport to=".default-layout">
      <ModalNewBoard
        :open="showNewBoardModal"
        @closeModal="showNewBoardModal = false"
      />
      <ModalHelp
        :open="showSidebarHelpModal"
        @closeModal="showSidebarHelpModal = false"
      />
    </Teleport>

    <div class="mb-3 flex h-8 shrink-0 items-center gap-2.5" :class="collapsed ? '' : 'w-full pl-2.5'">
      <IconKanri class="text-accent-logo-icon size-[22px] shrink-0" aria-hidden="true" />
      <template v-if="!collapsed">
        <span class="flex-1 text-base font-semibold">Kanri</span>
        <button
          class="icon-button size-8"
          :aria-label="$t('components.sidebar.collapse')"
          :title="$t('components.sidebar.collapse')"
          @click="settings.setSidebarCollapsed(true)"
        >
          <PhSidebarSimple class="size-[18px]" />
        </button>
      </template>
    </div>

    <button
      class="primary-button mb-2 flex shrink-0 items-center justify-center gap-2"
      :class="collapsed ? 'size-10' : 'h-[38px] w-full'"
      :aria-label="collapsed ? $t('components.sidebar.newBoard') : undefined"
      :title="collapsed ? $t('components.sidebar.newBoard') : undefined"
      @click="showNewBoardModal = true"
    >
      <PhPlus weight="bold" class="size-4" />
      <span v-if="!collapsed">{{ $t("components.sidebar.newBoard") }}</span>
    </button>

    <SidebarItem
      :label="$t('components.sidebar.search')"
      :collapsed="collapsed"
      :shortcut="searchShortcut"
      @click="showQuickSwitcher = true"
    >
      <PhMagnifyingGlass class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/" :label="$t('components.sidebar.home')" :collapsed="collapsed" :active="route.path === '/'">
      <PhHouse class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/journey" :label="$t('pages.journey.heading')" :collapsed="collapsed" :active="route.path === '/journey'">
      <PhPath class="size-[18px]" />
    </SidebarItem>

    <div class="custom-scrollbar-hidden flex min-h-0 w-full flex-1 flex-col gap-0.5 overflow-y-auto" :class="collapsed ? 'items-center pt-2' : ''">
      <template v-if="pins.length > 0">
        <h2 v-if="!collapsed" class="sidebar-heading">{{ $t("components.sidebar.pinned") }}</h2>
        <PinnedItem
          v-for="pin in pins"
          :key="pin.id"
          :board="pin"
          :collapsed="collapsed"
          :is-active="pin.id === currentBoardId"
          @setPinIcon="setPinIcon"
          @setPinTextIcon="setPinTextIcon"
          @clearPinIcon="clearPinIcon"
          @unpin="boardsStore.togglePin"
        />
      </template>

      <template v-if="!collapsed && recentBoards.length > 0">
        <h2 class="sidebar-heading">{{ $t("components.sidebar.recent") }}</h2>
        <SidebarItem
          v-for="board in recentBoards"
          :key="board.id"
          :to="`/kanban/${board.id}`"
          :label="board.title"
          :collapsed="false"
          :active="board.id === currentBoardId"
        >
          <PhKanban class="size-[18px]" />
        </SidebarItem>
      </template>
    </div>

    <SidebarItem
      v-if="collapsed && !isNarrow"
      :label="$t('components.sidebar.expand')"
      collapsed
      @click="settings.setSidebarCollapsed(false)"
    >
      <PhSidebarSimple class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/import" :label="$t('components.sidebar.importExport')" :collapsed="collapsed" :active="route.path === '/import'">
      <PhArrowsLeftRight class="size-[18px]" />
    </SidebarItem>
    <SidebarItem :label="$t('components.sidebar.help')" :collapsed="collapsed" @click="showSidebarHelpModal = true">
      <PhQuestion class="size-[18px]" />
    </SidebarItem>
    <SidebarItem to="/settings" :label="$t('components.sidebar.settings')" :collapsed="collapsed" :active="route.path === '/settings'">
      <PhGearSix class="size-[18px]" />
    </SidebarItem>
  </nav>
</template>

<script setup lang="ts">
import {
  PhArrowsLeftRight,
  PhGearSix,
  PhHouse,
  PhKanban,
  PhMagnifyingGlass,
  PhPath,
  PhPlus,
  PhQuestion,
  PhSidebarSimple,
} from "@phosphor-icons/vue";
import { isMac } from "@/utils/platform";

const route = useRoute();
const settings = useSettingsStore();
const boardsStore = useBoardsStore();
const { pins, recentBoards } = storeToRefs(boardsStore);
const { showNewBoardModal, showQuickSwitcher, showSidebarHelpModal } = storeToRefs(useLayoutStore());
const searchShortcut = isMac() ? "⌘K" : "Ctrl K";

const isNarrow = useMediaQuery("(max-width: 899px)");
const collapsed = computed(() => isNarrow.value || settings.sidebarCollapsed);
const currentBoardId = computed(() =>
  route.path.startsWith("/kanban/") ? String(route.params.id) : ""
);

const setPinIcon = (id: string, pinIcon: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = pinIcon;
    pin.pinIconText = undefined;
  });

const setPinTextIcon = (id: string, pinIconText: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = undefined;
    pin.pinIconText = pinIconText;
  });

const clearPinIcon = (id: string) =>
  boardsStore.mutateBoardPin(id, (pin) => {
    pin.pinIcon = undefined;
    pin.pinIconText = undefined;
  });

useEventListener(document, "keydown", (e: KeyboardEvent) => {
  if (e.key === "F1") showSidebarHelpModal.value = true;
});
</script>

<style scoped>
.sidebar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 2px;
  width: 232px;
  height: 100%;
  padding: 16px 12px;
  overflow: hidden;
  background-color: var(--surface-sidebar);
  border-right: 1px solid var(--border);
  transition: width var(--motion-medium) ease;
}

.sidebar.is-collapsed {
  width: 64px;
  align-items: center;
}

.sidebar-heading {
  padding: 16px 10px 4px;
  color: var(--text-dim);
  font-size: 12px;
  font-weight: 600;
}
</style>
