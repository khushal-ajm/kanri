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
  <div class="themes" role="radiogroup" :aria-labelledby="id">
    <h3 :id="id" class="col-span-full font-medium">{{ $t("pages.settings.sectionThemeHeading") }}</h3>
    <label v-for="option in options" :key="option.name" class="theme">
      <input
        type="radio"
        name="theme"
        class="sr-only"
        :value="option.name"
        :checked="theme.activeTheme === option.name"
        @change="choose(option.name)"
      >
      <span class="previews" aria-hidden="true">
        <span
          v-for="(colors, index) in option.previews"
          :key="index"
          class="preview"
          :style="{ backgroundColor: colors.background }"
        >
          <span class="side" :style="{ backgroundColor: colors.sidebar }">
            <span class="button" :style="{ backgroundColor: colors.accent }" />
          </span>
          <span v-for="cards in [2, 1]" :key="cards" class="column" :style="{ backgroundColor: colors.column }">
            <span v-for="card in cards" :key="card" class="card" :style="{ backgroundColor: colors.card }">
              <span :style="{ backgroundColor: colors.text }" />
            </span>
          </span>
        </span>
      </span>
      {{ $t(option.label) }}
    </label>
  </div>
</template>

<script setup lang="ts">
import type { ThemeIdentifiers } from "@/types/kanban-types";
import { resolveTokens } from "@/utils/themeTokens";
import { catppuccin, dark, light } from "@/utils/themes";

const id = useId();
const theme = useThemeStore();
const systemPrefersDark = usePreferredDark();

const BUILT_IN = { light, dark, catppuccin };

const tokensOf = (name: string) => resolveTokens(name, null, false);

const options = computed(() => [
  { name: "auto" as const, label: "pages.settings.autoThemeOption", previews: [tokensOf("light"), tokensOf("dark")] },
  { name: "light" as const, label: "pages.settings.lightThemeOption", previews: [tokensOf("light")] },
  { name: "dark" as const, label: "pages.settings.darkThemeOption", previews: [tokensOf("dark")] },
  { name: "catppuccin" as const, label: "pages.settings.catppuccinThemeOption", previews: [tokensOf("catppuccin")] },
  {
    name: "custom" as const,
    label: "pages.settings.customThemeOption",
    previews: [resolveTokens("custom", theme.savedCustomTheme, false)],
  },
]);

const choose = async (name: ThemeIdentifiers) => {
  const system = systemPrefersDark.value ? "dark" : "light";
  // Without a custom theme yet, start from the colours in use now
  const current = theme.activeTheme === "auto" ? system : theme.activeTheme;

  theme.autoThemeEnabled = name === "auto";
  if (name === "auto") await theme.toggleAutoTheme(system);
  else if (name === "custom") {
    const colors = theme.savedCustomTheme ?? BUILT_IN[current as keyof typeof BUILT_IN] ?? theme.colors ?? dark;
    await theme.setTheme("custom", { ...colors });
  } else await theme.setTheme(name, BUILT_IN[name]);
};
</script>

<style scoped>
.themes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 12px;
  padding: 14px 20px 18px;
}

.theme {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--text-mid);
  font-size: 13px;
  text-align: center;
  cursor: pointer;
}

.previews {
  display: flex;
  height: 72px;
  overflow: hidden;
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--border);
}

.theme:hover .previews {
  box-shadow: 0 0 0 1px var(--text-dim);
}

.theme:has(:checked) {
  color: var(--text);
  font-weight: 600;
}

.theme:has(:checked) .previews {
  box-shadow:
    0 0 0 2px var(--surface-card),
    0 0 0 4px var(--accent);
}

.theme:has(:focus-visible) .previews {
  outline: 2px solid var(--accent);
  outline-offset: 6px;
}

.preview {
  display: flex;
  flex: 1;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
}

.side {
  flex: none;
  width: 16px;
  height: 100%;
  margin-right: 2px;
  padding: 7px 3px;
}

.button {
  display: block;
  height: 8px;
  border-radius: 2px;
}

.column {
  display: flex;
  flex: 0 0 30px;
  flex-direction: column;
  gap: 3px;
  margin-top: 8px;
  padding: 3px;
  border-radius: 4px;
}

.card {
  height: 16px;
  padding: 4px 3px;
  border-radius: 2px;
}

.card > span {
  display: block;
  width: 70%;
  height: 2px;
  border-radius: 1px;
  opacity: 0.6;
}
</style>
