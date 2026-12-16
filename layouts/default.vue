<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev> -->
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
  <div
    :style="cssVars"
    :class="{ 'disable-animations': !settings.animationsEnabled }"
    class="default-layout flex h-screen overflow-hidden"
  >
    <template v-if="ready">
      <Sidebar />
      <div class="custom-scrollbar min-w-0 flex-1 overflow-auto">
        <slot />
      </div>
      <QuickSwitcher />
      <ToastHost />
    </template>
    <div
      v-else-if="boardsFailed"
      role="alert"
      class="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center"
    >
      <h1 class="text-2xl font-bold">{{ $t("components.loadError.title") }}</h1>
      <p class="text-dim-2 max-w-md">{{ $t("components.loadError.description") }}</p>
      <button class="primary-button mt-2 px-4 py-2" @click="reloadWindow">
        {{ $t("components.loadError.retry") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { tokensToCssVars } from "@/utils/themeTokens";

const { setLocale, setLocaleCookie } = useI18n();

const settings = useSettingsStore();
const theme = useThemeStore();
const layout = useLayoutStore();
const boards = useBoardsStore();

const systemPrefersDark = usePreferredDark();

// Pages wait for this, so they never render with default settings or colours
const ready = ref(false);
// Without the saved boards, changes could not be saved, so the app is not shown
const boardsFailed = ref(false);

/** Runs one loading step. A failure is logged and does not stop the other steps. */
const load = async (name: string, step: () => Promise<unknown>): Promise<boolean> => {
  try {
    await step();
    return true;
  } catch (error) {
    console.error(`Failed to load ${name}:`, error);
    return false;
  }
};

const applyLocale = async () => {
  const locale = settings.locale as Parameters<typeof setLocale>[0];
  await setLocale(locale);
  setLocaleCookie(locale);
};

onMounted(async () => {
  await load("settings", settings.loadSettings);
  await load("theme", theme.loadThemeSettings);
  await load("layout", layout.loadLayoutSettings);
  await load("locale", applyLocale);

  if (await load("boards", boards.init)) ready.value = true;
  else boardsFailed.value = true;
});

const reloadWindow = () => window.location.reload();

watch(systemPrefersDark, (isDark) => {
  if (theme.autoThemeEnabled) theme.toggleAutoTheme(isDark ? "dark" : "light");
});

const tokens = useThemeTokens();
const cssVars = computed(() => tokensToCssVars(tokens.value));
</script>

<style>
.default-layout {
  background-color: var(--bg-primary);
  color: var(--text);
  overscroll-behavior: none;
}

.bg-primary {
  background-color: var(--bg-primary);
}

.bg-primary-darker {
  background-color: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.fill-bg-primary-darker {
  fill: color-mix(in srgb, var(--bg-primary) 100%, black 10%);
}

.bg-elevation-1 {
  background-color: var(--elevation-1);
}

.bg-elevation-2 {
  background-color: var(--elevation-2);
}

.bg-elevation-2-hover:hover {
  background-color: var(--surface-hover);
}

.bg-elevation-3 {
  background-color: var(--elevation-3);
}

.bg-elevation-3-hover:hover {
  background-color: var(--elevation-3);
}

.bg-elevation-4 {
  background-color: color-mix(in srgb, var(--elevation-3) 95%, white);
}

.bg-button-text {
  background-color: var(--text-buttons);
}

.bg-accent {
  background-color: var(--accent);
}

.bg-accent:hover {
  background-color: var(--accent-darker);
}

.bg-accent-no-hover {
  background-color: var(--accent);
}

.border-b-bg-primary {
  border-bottom-color: var(--bg-primary);
}

.border-elevation-1 {
  border-color: var(--elevation-1);
}

.border-elevation-2 {
  border-color: var(--elevation-2);
}

.border-elevation-3 {
  border-color: var(--elevation-3);
}

.border-dim {
  border-color: var(--text-dim);
}

.border-accent {
  border-color: var(--accent);
}

.border-accent-focus:focus {
  border-color: var(--accent);
}

.text-accent-lighter {
  color: color-mix(in srgb, var(--accent) 70%, white);
}

.text-accent-logo-icon {
  color: var(--logo-accent);
}

.text-accent {
  color: var(--accent);
}

.text-accent-hover:hover {
  color: var(--accent);
}

.text-accent-darker-hover:hover {
  color: var(--accent-darker);
}

.text-normal {
  color: var(--text);
}

.text-dim-1 {
  color: var(--text-dim-1);
}

.text-dim-2 {
  color: var(--text-dim-2);
}

.text-dim-3 {
  color: var(--text-dim-3);
}

.text-dim-3-placeholder::placeholder {
  color: var(--text-dim-3);
}

.text-dim-4 {
  color: var(--text-dim-4);
}

.text-buttons {
  color: var(--text-buttons);
}

.text-no-overflow {
  overflow-wrap: break-word;
  white-space: normal;
  overflow: hidden;
}

.text-no-overflow-task {
  overflow-wrap: anywhere;
  white-space: normal;
  overflow: hidden;
}

.text-dim {
  color: var(--text-dim);
}

.text-danger {
  color: var(--danger);
}

.transition-button {
  transition: background-color var(--motion-fast), color var(--motion-fast);
}

.primary-button {
  border-radius: 9px;
  background-color: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
  transition: background-color var(--motion-fast);
}

.primary-button:hover {
  background-color: var(--accent-darker);
}

.quiet-button,
.icon-button {
  border-radius: 8px;
  color: var(--text-mid);
  transition: background-color var(--motion-fast);
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.quiet-button:hover,
.icon-button:hover {
  background-color: var(--surface-hover);
}

.field {
  border: 1px solid var(--border);
  border-radius: 9px;
  background-color: var(--surface-card);
  color: var(--text);
}

.field::placeholder {
  color: var(--text-dim);
}

[role="switch"][data-state="unchecked"] {
  background-color: var(--text-dim);
}

[role="switch"] > [data-state="unchecked"] {
  background-color: var(--bg-primary);
}

.menu-panel {
  z-index: 99999;
  min-width: 190px;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background-color: var(--surface-card);
  box-shadow: var(--shadow-popup);
  color: var(--text);
  outline: none;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 34px;
  padding: 5px 10px;
  border-radius: 7px;
  text-align: left;
  cursor: pointer;
  outline: none;
}

.menu-item > svg {
  flex-shrink: 0;
  width: 17px;
  height: 17px;
  color: var(--text-dim);
}

.menu-item[data-highlighted],
.menu-item[data-state="open"] {
  background-color: var(--menu-hover);
}

.menu-item[data-disabled] {
  opacity: 0.5;
  cursor: default;
}

.menu-item.is-danger,
.menu-item.is-danger > svg {
  color: var(--danger);
}

kbd {
  padding: 0 5px;
  border: 1px solid var(--border);
  border-radius: 5px;
  color: var(--text-dim);
  font: 500 12px/18px "Inter Variable", system-ui, sans-serif;
}

.menu-separator {
  height: 1px;
  margin: 5px 4px;
  background-color: var(--border);
}

.checkbox {
  display: inline-grid;
  flex-shrink: 0;
  width: 17px;
  height: 17px;
  border: 1.5px solid var(--text-dim);
  border-radius: 4px;
  background-color: transparent;
  appearance: none;
  cursor: pointer;
  place-items: center;
}

.checkbox:checked {
  border-color: var(--accent);
  background-color: var(--accent);
}

.checkbox:checked::before {
  width: 12px;
  height: 12px;
  background-color: var(--on-accent);
  clip-path: polygon(13% 48%, 1% 60%, 37% 93%, 99% 22%, 86% 10%, 36% 68%);
  content: "";
}

.page-enter-active,
.page-leave-active {
  transition: opacity var(--motion-fast) ease;
}

.page-enter-from,
.page-leave-to {
  opacity: 0;
}
</style>
