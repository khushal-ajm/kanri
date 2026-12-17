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

<!-- The agent access rows under the switch in Settings: whether an agent is
connected, and the setup to copy into Claude Code and Cursor. -->

<template>
  <SettingRow v-slot="{ id }" :label="$t('pages.settings.agentStatusHeading')">
    <p role="status" :aria-labelledby="id" class="flex items-center gap-2 text-[13px]">
      <span
        aria-hidden="true"
        class="agent-status-dot"
        :class="{ 'agent-status-dot-on': status === 'connected' }"
      />
      <span :class="{ 'text-dim': status !== 'connected' }">{{ $t(`pages.settings.agentStatus.${status}`) }}</span>
    </p>
  </SettingRow>
  <AgentSetupSnippet
    :label="$t('pages.settings.agentSetupClaudeCodeHeading')"
    :description="$t('pages.settings.agentSetupClaudeCodeSubtext')"
    :copy-label="$t('pages.settings.agentSetupClaudeCodeCopy')"
    :text="claudeCodeCommand(helperPath, devSocketPath)"
  />
  <AgentSetupSnippet
    :label="$t('pages.settings.agentSetupCursorHeading')"
    :description="$t('pages.settings.agentSetupCursorSubtext')"
    :copy-label="$t('pages.settings.agentSetupCursorCopy')"
    :text="cursorConfig(helperPath, devSocketPath)"
  />
</template>

<script setup lang="ts">
import { appDataDir } from "@tauri-apps/api/path";

const settings = useSettingsStore();
const connected = useAgentConnection();
const helperPath = useRuntimeConfig().public.agentHelperPath as string;

// A development build listens on its own socket (agent-dev.sock, see src-tauri/src/agent_relay.rs),
// so the setup it offers points the helper there instead of at the installed app
const devSocketPath = ref<string>();
onMounted(async () => {
  if (import.meta.dev) devSocketPath.value = `${await appDataDir()}/agent-dev.sock`;
});

const status = computed(() => {
  if (!settings.agentAccessEnabled) return "off";
  return connected.value ? "connected" : "waiting";
});
</script>

<style>
.agent-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  border: 1px solid var(--text-dim);
}

.agent-status-dot-on {
  border-color: var(--accent);
  background-color: var(--accent);
}
</style>
