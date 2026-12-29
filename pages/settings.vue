<!-- SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, gitoak -->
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
  <main class="mx-auto max-w-[768px] px-6 pb-4 pt-8">
    <ModalConfirmation
      :open="deleteDataModalVisible"
      :close-button-text="$t('general.cancelAction')"
      :confirm-button-text="$t('pages.settings.deleteAllDataConfirmationAction')"
      :description="$t('pages.settings.deleteAllDataConfirmationDescription')"
      :title="$t('pages.settings.deleteAllDataConfirmationHeading')"
      @closeModal="deleteDataModalVisible = false"
      @confirmAction="deleteAllData"
    />

    <h1 class="mb-6 text-[28px] font-semibold tracking-tight">{{ $t("pages.settings.settingsHeading") }}</h1>

    <SettingGroup :title="$t('pages.settings.groupAppearance')">
      <ThemePicker />
      <template v-if="theme.activeTheme === 'custom'">
        <CustomThemeEditor />
        <SettingRow
          :label="$t('pages.settings.customThemeImportHeading')"
          :description="$t('pages.settings.customThemeImportHeadingSubtext')"
        >
          <div class="flex gap-2">
            <button type="button" class="outline-button h-9 px-3" @click="importThemeFromJson">
              {{ $t("general.importAction") }}
            </button>
            <button type="button" class="outline-button h-9 px-3" @click="exportThemeToJson">
              {{ $t("general.exportAction") }}
            </button>
          </div>
        </SettingRow>
      </template>
      <SettingSwitch
        :label="$t('pages.settings.miscellaneousAnimationsHeading')"
        :description="$t('pages.settings.miscellaneousAnimationsSubtext')"
        :value="settings.animationsEnabled"
        @change="settings.setAnimationsEnabled"
      />
    </SettingGroup>

    <SettingGroup :title="$t('pages.settings.groupBoards')">
      <SettingRow
        :label="$t('pages.settings.preferencesZoomHeading')"
        :description="$t('pages.settings.preferencesZoomSubtext')"
      >
        <KanbanZoomAdjustment />
      </SettingRow>
      <SettingSwitch
        :label="$t('pages.settings.preferencesAddToTopButtonHeading')"
        :description="$t('pages.settings.preferencesAddToTopButtonSubtext')"
        :value="settings.addToTopOfColumnButtonEnabled"
        @change="settings.setAddToTopOfColumnButtonEnabled"
      />
      <SettingSwitch
        :label="$t('pages.settings.preferencesDisplayNumberOfCardsHeading')"
        :description="$t('pages.settings.preferencesDisplayNumberOfCardsSubtext')"
        :value="settings.displayColumnCardCountEnabled"
        @change="settings.setDisplayColumnCardCountEnabled"
      />
      <SettingSwitch
        :label="$t('pages.settings.preferencesDefaultRelativeDueDatesHeading')"
        :description="$t('pages.settings.preferencesDefaultRelativeDueDatesSubtext')"
        :value="settings.defaultRelativeDueDatesEnabled"
        @change="settings.setDefaultRelativeDueDatesEnabled"
      />
    </SettingGroup>

    <SettingGroup :title="$t('pages.settings.groupGeneral')">
      <SettingRow
        v-slot="{ id }"
        :label="$t('pages.settings.languageSelectorHeading') + (locale === 'en' ? '' : ' (Language)')"
        :description="$t('pages.settings.languageSelectorSubtext')"
      >
        <LanguageSelector :aria-labelledby="id" />
      </SettingRow>
      <SettingSwitch
        :label="$t('pages.settings.miscellaneousDisableSpellcheckHeading')"
        :description="$t('pages.settings.miscellaneousDisableSpellcheckSubtext')"
        :value="settings.disableSpellcheck"
        @change="settings.setDisableSpellcheck"
      />
      <SettingSwitch
        :label="$t('pages.settings.miscellaneousAutostartHeading')"
        :description="$t('pages.settings.miscellaneousAutostartSubtext')"
        :value="settings.autostartEnabled"
        @change="settings.setAutostartEnabled"
      />
    </SettingGroup>

    <SettingGroup v-if="agentAccessSupported" :title="$t('pages.settings.groupAgentAccess')">
      <SettingSwitch
        :label="$t('pages.settings.agentAccessHeading')"
        :description="$t('pages.settings.agentAccessSubtext')"
        :value="settings.agentAccessEnabled"
        @change="settings.setAgentAccessEnabled"
      />
      <AgentAccessSetup />
    </SettingGroup>

    <SettingGroup :title="$t('pages.settings.groupData')">
      <SettingRow
        :label="$t('pages.import.importExportHeading')"
        :description="$t('pages.import.importExportSubtext')"
      >
        <NuxtLink to="/import" class="outline-button h-9 px-3">{{ $t("pages.settings.openImport") }}</NuxtLink>
      </SettingRow>
      <SettingRow
        :label="$t('pages.settings.attachmentsSpaceHeading')"
        :description="$t('pages.settings.attachmentsSpaceSubtext', { size: formatSize(attachmentBytes(boardsStore.boards), locale) })"
      />
      <SettingRow
        :label="$t('pages.settings.miscellaneousDeleteAllDataHeading')"
        :description="$t('pages.settings.miscellaneousDeleteAllDataSubtext')"
      >
        <button type="button" class="danger-button h-9 px-4" @click="deleteDataModalVisible = true">
          {{ $t("general.deleteAction") }}
        </button>
      </SettingRow>
    </SettingGroup>
  </main>
</template>

<script setup lang="ts">
import { kanriThemeSchema } from "@/types/json-schemas";
import { useBoardsStore } from "@/stores/boards";
import { attachmentBytes, formatSize } from "@/utils/attachments";
import { message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

const router = useRouter();

const settings = useSettingsStore();
const theme = useThemeStore();
const boardsStore = useBoardsStore();

const { t, locale } = useI18n();

const agentAccessSupported = supportsAgentAccess();

const deleteDataModalVisible = ref(false);

const deleteAllData = async () => {
  await settings.deleteAllData();

  router.go(0);

  await message("Successfully deleted data.", { title: "Kanri", kind: "info" });
};

const exportThemeToJson = async () => {
  const filePath = await save({
    defaultPath: "./kanri_theme_export.json",
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: t("pages.settings.exportThemeDialogTitle"),
  });

  const fileContents = JSON.stringify(theme.colors, null, 2);

  if (filePath == null) return;
  await writeTextFile(filePath, fileContents);
};

const importThemeFromJson = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    multiple: false,
  });

  if (selected === null) return;

  const textFile = await readTextFile(selected as string);
  if (!textFile) return;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(textFile);
  } catch (error) {
    console.error("Could not parse imported JSON;", error);
    await message(t("pages.settings.loadJsonErrorMessage"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (parsedJson === null) return;

  let zodParsed = null;
  try {
    zodParsed = kanriThemeSchema.parse(parsedJson);
  } catch (error) {
    console.error(error);
    await message(t("pages.settings.parseJsonErrorMessage"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (zodParsed === null) return;

  await theme.setTheme("custom", zodParsed);
};
</script>
