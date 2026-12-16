<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, jynxbt -->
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
  <div class="field relative flex h-9 w-56 items-center gap-2 px-2.5 focus-within:border-accent">
    <PhMagnifyingGlass class="text-dim size-4 shrink-0" />
    <span v-if="searchFilter" class="shrink-0 font-semibold">{{ searchFilter }}</span>
    <input
      v-model="displayModel"
      :aria-label="$t('components.kanban.searchBar.placeholder')"
      :placeholder="$t('components.kanban.searchBar.placeholder')"
      class="filter-input min-w-0 flex-1 bg-transparent"
      type="text"
      @focus="showSuggestions = true"
      @blur="handleBlur"
      @input="handleInput"
      @keydown.backspace="handleBackspace"
    >
    <button
      v-if="(displayModel?.length ?? 0) > 0 || searchFilter"
      type="button"
      class="icon-button -mr-1.5 size-7"
      :aria-label="$t('components.kanban.searchBar.clear')"
      @click="clearSearch"
    >
      <PhX class="size-4" />
    </button>
    <div v-if="showSuggestions && !displayModel && !searchFilter" class="menu-panel absolute right-0 top-11 w-full">
      <p class="text-dim px-2.5 pb-1 pt-0.5 text-xs font-semibold">
        {{ $t("components.kanban.searchBar.filterBy") }}
      </p>
      <button
        v-for="filter in (['name', 'tag', 'description'] as const)"
        :key="filter"
        type="button"
        tabindex="-1"
        class="menu-item filter-option"
        @mousedown.prevent="addFilter(`${filter}:`)"
      >
        {{ $t(`components.kanban.searchBar.${filter}`) }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";
import { ref, computed, watch } from "vue";

const showSuggestions = ref(false);
const model = defineModel<string>();
const displayModel = ref("");
const activeFilter = ref("");

const handleBlur = () => {
  setTimeout(() => {
    showSuggestions.value = false;
  }, 50);
};

const handleInput = () => {
  if (displayModel.value.includes("name:")) {
    activeFilter.value = "name:";
    displayModel.value = displayModel.value.replace("name:", "");
  } else if (displayModel.value.includes("tag:")) {
    activeFilter.value = "tag:";
    displayModel.value = displayModel.value.replace("tag:", "");
  } else if (displayModel.value.includes("description:")) {
    activeFilter.value = "description:";
    displayModel.value = displayModel.value.replace("description:", "");
  }

  updateModelValue();
};

const handleBackspace = (event: { preventDefault: () => void }) => {
  if (displayModel.value === "" && activeFilter.value) {
    event.preventDefault();
    activeFilter.value = "";
    updateModelValue();
  }
};

// add a filter prefix
const addFilter = (filter: string) => {
  activeFilter.value = filter;
  updateModelValue();
};

const clearSearch = () => {
  displayModel.value = "";
  activeFilter.value = "";
  model.value = "";
};

// update the actual model value based on filter and display value
const updateModelValue = () => {
  model.value = activeFilter.value + displayModel.value;
};

// update display value when model changes externally
watch(
  model,
  (newValue) => {
    if (!newValue) {
      displayModel.value = "";
      activeFilter.value = "";
      return;
    }
    if (newValue.startsWith("name:")) {
      activeFilter.value = "name:";
      displayModel.value = newValue.replace("name:", "");
    } else if (newValue.startsWith("tag:")) {
      activeFilter.value = "tag:";
      displayModel.value = newValue.replace("tag:", "");
    } else if (newValue.startsWith("description:")) {
      activeFilter.value = "description:";
      displayModel.value = newValue.replace("description:", "");
    } else {
      displayModel.value = newValue;
      activeFilter.value = "";
    }
  },
  { immediate: true }
);

const searchFilter = computed(() => {
  return activeFilter.value || false;
});
</script>

<style scoped>
.filter-input:focus-visible {
  outline: none;
}

.filter-input::placeholder {
  color: var(--text-dim);
}

.filter-option:hover {
  background-color: var(--menu-hover);
}
</style>
