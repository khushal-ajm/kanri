<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab, gruen132 -->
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
  <ContextMenuRoot>
    <ContextMenuTrigger as-child>
      <div :class="collapsed ? '' : 'w-full'">
        <SidebarItem
          :to="`/kanban/${props.board.id}`"
          :label="props.board.title"
          :collapsed="collapsed"
          :active="isActive"
        >
          <span v-if="customChar" class="text-base leading-none">{{ customChar }}</span>
          <PhKanban v-else-if="!props.board.pinIcon" class="size-[18px]" />
          <component :is="selectedIcon" v-else class="size-[18px]" />
        </SidebarItem>
      </div>
    </ContextMenuTrigger>

    <ContextMenuPortal to=".default-layout">
      <ContextMenuContent class="menu-panel w-[300px]">
        <div class="tabs" role="tablist">
          <button
            v-for="tab in (['icons', 'custom'] as const)"
            :key="tab"
            type="button"
            role="tab"
            :aria-selected="activeTab === tab"
            @click="activeTab = tab"
          >
            {{ $t(`components.sidebar.pinMenu.${tab}`) }}
          </button>
        </div>

        <template v-if="activeTab === 'icons'">
          <input
            v-model="searchQuery"
            type="text"
            class="field mb-2 h-9 w-full px-3"
            :aria-label="$t('components.sidebar.pinMenu.search')"
            :placeholder="$t('components.sidebar.pinMenu.search')"
            @keydown.stop
          >
          <div class="custom-scrollbar max-h-[300px] overflow-y-auto">
            <template v-for="group in iconGroups" :key="group.name">
              <ContextMenuLabel v-if="group.name" class="text-dim px-1.5 pb-1 pt-2 text-xs font-semibold capitalize">
                {{ group.name }}
              </ContextMenuLabel>
              <div class="grid grid-cols-6 gap-1">
                <ContextMenuItem
                  v-for="icon in group.icons"
                  :key="icon.name"
                  class="pin-icon"
                  :class="{ 'is-selected': selectedIconName === icon.name && !customChar }"
                  :aria-label="icon.name"
                  :title="icon.name"
                  @select="selectIcon(icon.component, icon.name)"
                >
                  <component :is="icon.component" class="size-5" />
                </ContextMenuItem>
              </div>
            </template>
          </div>
        </template>

        <form v-else class="p-1" @submit.prevent="applyCustomChar">
          <label class="text-dim mb-1.5 block text-[13px]" :for="`${props.board.id}-character`">
            {{ $t("components.sidebar.pinMenu.character") }}
          </label>
          <div class="flex gap-2">
            <input
              :id="`${props.board.id}-character`"
              v-model="customCharInput"
              type="text"
              class="field h-9 w-16 text-center text-base"
              @keydown.stop
            >
            <button type="submit" class="primary-button h-9 px-3">{{ $t("general.saveAction") }}</button>
            <button v-if="customChar" type="button" class="quiet-button h-9 px-3" @click="clearCustomChar">
              {{ $t("components.sidebar.pinMenu.clear") }}
            </button>
          </div>
        </form>

        <div class="menu-separator" />
        <ContextMenuItem class="menu-item" @select="unpin">
          <PhPushPinSlash />{{ $t("pages.kanban.unpinBoardAction") }}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenuPortal>
  </ContextMenuRoot>
</template>

<script setup lang="ts">
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuPortal,
  ContextMenuRoot,
  ContextMenuTrigger,
} from "radix-vue";
import { PhKanban, PhPushPinSlash } from "@phosphor-icons/vue";
import type { Component } from "vue";
import {
  availableIcons,
  categories,
  getIconsByCategory,
  searchIcons,
} from "@/utils/iconManager";

const props = defineProps<{
  board: { id: string; title: string; pinIcon?: string; pinIconText?: string };
  isActive: boolean;
  collapsed: boolean;
}>();

const emit = defineEmits([
  "setPinIcon",
  "setPinTextIcon",
  "clearPinIcon",
  "unpin",
]);

const searchQuery = ref("");

const selectedIconName = ref("");
const selectedIcon = shallowRef<Component>(availableIcons[0].component);
const customChar = ref<string>("");
const customCharInput = ref("");
const activeTab = ref<'icons' | 'custom'>(customChar.value ? 'custom' : 'icons');

const iconGroups = computed(() =>
  searchQuery.value
    ? [{ name: "", icons: searchIcons(searchQuery.value) }]
    : categories.map((name) => ({ name, icons: getIconsByCategory(name) }))
);

onMounted(async () => {
  if (props.board.pinIconText) {
    customChar.value = props.board.pinIconText;
    customCharInput.value = props.board.pinIconText;
  } else if (props.board.pinIcon) {
    const savedIcon = availableIcons.find(
      (icon) => icon.name === props.board.pinIcon
    );
    if (savedIcon) {
      selectedIcon.value = savedIcon.component;
      selectedIconName.value = savedIcon.name;
    }
  }
});

const selectIcon = async (icon: Component, name: string) => {
  customChar.value = ""; // reset custom char when selecting an icon
  selectedIcon.value = icon;
  selectedIconName.value = name;
  emit("setPinIcon", props.board.id, name);
};

const applyCustomChar = () => {
  const value = customCharInput.value.trim();
  if (!value) return;

  // Use at most one visible grapheme cluster (allow emoji sequences, flags, etc.)
  let truncated = value;
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    const iterator = segmenter.segment(value)[Symbol.iterator]();
    const first = iterator.next();
    truncated = first.value ? first.value.segment : "";
  } else {
    truncated = Array.from(value)[0] || "";
  }
  customChar.value = truncated;
  emit("setPinTextIcon", props.board.id, truncated);
};

const clearCustomChar = () => {
  customChar.value = "";
  customCharInput.value = "";
  emit("clearPinIcon", props.board.id);
};

const unpin = () => {
  emit("unpin", props.board.id);
};
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 2px;
  margin-bottom: 8px;
  padding: 3px;
  border-radius: 9px;
  background-color: var(--bg-primary);
}

.tabs button {
  flex: 1;
  height: 28px;
  border-radius: 7px;
  color: var(--text-mid);
  font-size: 13px;
}

.tabs button[aria-selected="true"] {
  background-color: var(--surface-card);
  box-shadow: var(--shadow-card);
  color: var(--text);
  font-weight: 600;
}

.pin-icon {
  display: grid;
  height: 40px;
  border-radius: 8px;
  color: var(--text-mid);
  cursor: pointer;
  outline: none;
  place-items: center;
}

.pin-icon[data-highlighted] {
  background-color: var(--menu-hover);
}

.pin-icon.is-selected {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}
</style>
