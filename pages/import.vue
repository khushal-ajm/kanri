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
    <h1 class="mb-6 text-[28px] font-semibold tracking-tight">{{ $t("pages.import.importExportHeading") }}</h1>

    <p v-if="copying" role="status" class="text-dim mb-4 text-[13px]">{{ $t("pages.import.copyingFiles") }}</p>

    <SettingGroup :title="$t('general.importAction')">
      <div class="px-5 py-4">
        <h3 class="font-medium">{{ $t("pages.import.importTabPartialHeading") }}</h3>
        <p class="text-dim text-[13px]">{{ $t("pages.import.importTabPartialSubtext") }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFromKanriBoard)">
            {{ $t("pages.import.importOptionKanri") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importBoardFolder)">
            {{ $t("pages.import.importFolder") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFromTrelloBoard)">
            {{ $t("pages.import.importOptionTrello") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFromGithubProject)">
            {{ $t("pages.import.importOptionGithub") }}
          </button>
        </div>
      </div>
      <div class="px-5 py-4">
        <h3 class="font-medium">{{ $t("pages.import.importTabFullHeading") }}</h3>
        <p class="text-danger flex items-start gap-1.5 text-[13px]">
          <PhWarning weight="bold" class="mt-[3px] size-3.5 shrink-0" />
          {{ $t("pages.import.importTabFullSubtext") }}
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFromKanriFull)">
            {{ $t("pages.import.importOptionKanri") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFullFolder)">
            {{ $t("pages.import.importFolder") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('import', importFromKanbanElectronFull)">
            {{ $t("pages.import.importOptionKanbanElectron") }}
          </button>
        </div>
      </div>
    </SettingGroup>

    <SettingGroup :title="$t('general.exportAction')">
      <SettingRow
        :label="$t('pages.import.exportTabPartialHeading')"
        :description="$t('pages.import.exportTabPartialSubtext')"
      >
        <Dropdown align="end">
          <template #trigger>
            <button type="button" class="outline-button h-9 px-3" :disabled="boards.length === 0 || !!busy">
              {{ $t("pages.import.exportTabPartialSelectButton") }}
              <PhCaretDown class="size-3.5" />
            </button>
          </template>
          <template #content>
            <div class="custom-scrollbar max-h-80 w-72 overflow-y-auto">
              <DropdownMenuItem
                v-for="board in boards"
                :key="board.id"
                class="menu-item"
                @select="run('export', () => exportSingleBoard(board.id))"
              >
                <span class="truncate">{{ board.title }}</span>
              </DropdownMenuItem>
            </div>
          </template>
        </Dropdown>
      </SettingRow>
      <SettingRow
        :label="$t('pages.import.exportTabFullHeading')"
        :description="$t('pages.import.exportTabFullSubtext')"
      >
        <button type="button" class="outline-button h-9 px-3" :disabled="!!busy" @click="run('export', exportJSON)">
          {{ $t("pages.import.exportTabFullButton") }}
        </button>
      </SettingRow>
    </SettingGroup>
  </main>
</template>

<script setup lang="ts">
import type { Board, Column, Tag, Card } from "@/types/kanban-types";

import { useTauriStore } from "@/stores/tauriStore";
import { useBoardsStore } from "@/stores/boards";
import { forgetCardNumbers } from "@/utils/cardFields";
import {
  kanbanElectronJsonSchema,
  kanriBoardSchema,
  kanriJsonSchema,
  trelloJsonSchema,
} from "@/types/json-schemas";
import { AttachmentFileError } from "@/utils/attachmentFiles";
import { exportData, missingFilesMessage } from "@/utils/exportBoard";
import { discardCopies, importFiles, readExportData } from "@/utils/exportFiles";
import { trelloLinks } from "@/utils/trelloImport";
import { PhCaretDown, PhWarning } from "@phosphor-icons/vue";
import { ask, message, open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import { useI18n } from "vue-i18n";
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { ZodError, z } from "zod";

const router = useRouter();

const store = useTauriStore().store;
const globalSettingsStore = useSettingsStore();
const boardsStore = useBoardsStore();
const theme = useThemeStore();

const { t, locale } = useI18n();

const boards: Ref<Board[]> = ref([]);

onMounted(async () => {
  boards.value = ((await store.get("boards")) as Board[]) || [];
});

const busy = ref<"import" | "export" | null>(null);
const copying = ref(false);

/** One import or export at a time. */
const run = async (kind: "import" | "export", action: () => Promise<unknown>) => {
  if (busy.value) return;
  busy.value = kind;
  try {
    await action();
  } finally {
    busy.value = null;
    copying.value = false;
  }
};

onBeforeRouteLeave(() => {
  if (busy.value !== "import") return true;
  void message(t("pages.import.importLeaveBlocked"), { title: "Kanri", kind: "info" });
  return false;
});

/** The one message that closes an export. */
const reportExport = async (result: { missing: string[] } | null, successKey: string) => {
  copying.value = false;
  if (!result) return;
  if (result.missing.length === 0) await message(t(successKey), { kind: "info" });
  else await message(missingFilesMessage("pages.import.exportFilesMissing", result.missing, t), { kind: "warning" });
};

const showCopying = () => {
  copying.value = true;
};

const exportJSON = async () => {
  const savedBoards = await store.get("boards");
  const boardSortingOption = await store.get("boardSortingOption");
  const pins = await store.get("pins");
  const reverseSorting = await store.get("reverseSorting");
  const activeTheme = await store.get("activeTheme");
  const colors = await store.get("colors");
  const savedCustomTheme = await store.get("savedCustomTheme");
  const columnZoomLevel = await store.get("columnZoomLevel");
  const lastInstalledVersion = await store.get("lastInstalledVersion");
  const animationsEnabled = await store.get("animationsEnabled");
  const defaultRelativeDueDatesEnabled = await store.get(
    "defaultRelativeDueDatesEnabled"
  );
  const addToTopOfColumnButtonEnabled = await store.get(
    "addToTopOfColumnButtonEnabled"
  );
  const displayColumnCardCountEnabled = await store.get(
    "displayColumnCardCountEnabled"
  );
  const sidebarCollapsed = await store.get("sidebarCollapsed");
  const lastCardNumber = await store.get("lastCardNumber");
  const agentAccessEnabled = await store.get("agentAccessEnabled");

  const data = {
    activeTheme,
    boardSortingOption,
    boards: savedBoards,
    pins,
    colors,
    columnZoomLevel,
    lastInstalledVersion,
    savedCustomTheme,
    reverseSorting,
    animationsEnabled,
    defaultRelativeDueDatesEnabled,
    addToTopOfColumnButtonEnabled,
    displayColumnCardCountEnabled,
    sidebarCollapsed,
    lastCardNumber,
    agentAccessEnabled,
  };

  const name = `${new Date().toISOString().slice(0, 10)}_kanri_data_export`;
  const names = { file: `${name}.json`, folder: name, title: t("pages.import.exportFullJsonDialogTitle") };
  const result = await exportData(data, (savedBoards as Board[] | undefined) ?? [], names, t, locale.value, showCopying);
  await reportExport(result, "pages.import.exportFullJsonSuccessMessage");
};

const exportSingleBoard = async (boardId: string) => {
  const boardToExport = boards.value.find((board) => board.id === boardId);

  if (!boardToExport) {
    await message(t("pages.import.exportPartialJsonErrorBoardNotFound"), {
      kind: "error",
    });
    return;
  }

  const name = `${new Date().toISOString().slice(0, 10)}_kanri_board_export_${boardId}`;
  const names = { file: `${name}.json`, folder: name, title: t("pages.import.exportPartialJsonDialogTitle") };
  const result = await exportData(boardToExport, [boardToExport], names, t, locale.value, showCopying);
  await reportExport(result, "pages.import.exportPartialJsonSuccessMessage");
};

/** Asks for a folder Kanri exported and reads its data.json. */
const pickExportFolder = async () => {
  const folder = await open({ directory: true, recursive: true, title: t("pages.import.importFolderDialogTitle") });
  if (typeof folder !== "string") return null;
  const read = await readExportData(folder);
  if ("problem" in read) {
    const key = read.problem === "missing" ? "pages.import.importFolderInvalid" : "pages.import.importFolderUnreadable";
    await message(t(key), { title: "Kanri", kind: "error" });
    return null;
  }
  return { folder, text: read.text };
};

/**
 * Copies in the files of an export folder, before anything is saved. Returns the
 * names of those the folder lacks and the IDs of the copies, or null, having told
 * the user, if copying failed.
 */
const copyImportedFiles = async (folder: string, imported: Board[]) => {
  showCopying();
  try {
    return await importFiles(folder, imported);
  } catch (error) {
    console.error("Could not copy the imported files:", error);
    const diskFull = error instanceof AttachmentFileError && error.reason === "diskFull";
    await message(t(diskFull ? "pages.import.importFilesDiskFull" : "pages.import.importFilesFailed"), {
      title: "Kanri",
      kind: "error",
    });
    return null;
  } finally {
    copying.value = false;
  }
};

const nothingCopied = { missing: [] as string[], copies: [] as string[] };

/** Saves what an import read. Returns false, having told the user, if it could not. */
const saveImport = async (copies: string[], ...args: Parameters<typeof boardsStore.applyImport>) => {
  try {
    await boardsStore.applyImport(...args);
    return true;
  } catch (error) {
    console.error("Could not save the import:", error);
    // Only now that the store no longer holds the imported boards
    await discardCopies(copies, boardsStore.boards);
    await message(t("pages.import.importSaveFailed"), { title: "Kanri", kind: "error" });
    return false;
  }
};

/** The one message that closes an import. */
const reportImport = async (missing: string[], successKey: string) => {
  if (missing.length === 0) await message(t(successKey), { kind: "info" });
  else await message(missingFilesMessage("pages.import.importFilesMissing", missing, t), { kind: "warning" });
};

/**
 * The card counter imported cards are numbered after: at least as high as any
 * number handed out so far, in this session (which may not be saved yet), on
 * disk, or in an imported file.
 */
const cardCounterFloor = async (imported = 0) =>
  Math.max(boardsStore.lastCardNumber, (await store.get<number>("lastCardNumber")) ?? 0, imported);

const importFromKanriFull = async () => {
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

  await importFull(await readTextFile(selected as string));
};

const importFullFolder = async () => {
  const picked = await pickExportFolder();
  if (picked) await importFull(picked.text, picked.folder);
};

/** Replaces everything with an export. `folder` holds its attached files, if it has any. */
const importFull = async (textFile: string, folder?: string) => {
  if (!textFile) return;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(textFile);
  } catch (error) {
    console.error("Could not parse imported JSON;", error);
    await message(t("pages.import.importErrorBadJson"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (parsedJson === null) return;

  let zodParsed = null;
  try {
    zodParsed = kanriJsonSchema.parse(parsedJson);
  } catch (error) {
    console.error(error);
    if (
      //@ts-expect-error we do not know what type of error we will receive
      error.issues[0].code === "invalid_type" &&
      //@ts-expect-error we do not know what type of error we will receive
      error.issues[0].path[0] === "boards" &&
      //@ts-expect-error we do not know what type of error we will receive
      error.issues[0].received === "null"
    ) {
      return await message(t("pages.import.importErrorNoBoards"), {
        title: "Kanri",
        kind: "error",
      });
    }

    await message(t("pages.import.importErrorGoodJsonFaultyData"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (zodParsed === null) return;

  const files = folder ? await copyImportedFiles(folder, zodParsed.boards) : nothingCopied;
  if (files === null) return;

  // Imported cards get fresh numbers, after any number handed out here or in the export, and their links follow them
  const numbering = { after: await cardCounterFloor(zodParsed.lastCardNumber ?? undefined), keepOtherLinks: true };
  if (!(await saveImport(files.copies, zodParsed.boards, { replace: true, pins: zodParsed.pins ?? [], numbering }))) return;
  store.set("colors", zodParsed.colors);
  store.set("activeTheme", zodParsed.activeTheme);
  store.set("columnZoomLevel", zodParsed.columnZoomLevel);
  store.set("boardSortingOption", zodParsed.boardSortingOption);
  store.set("savedCustomTheme", zodParsed.savedCustomTheme);
  store.set("lastInstalledVersion", zodParsed.lastInstalledVersion);
  store.set("animationsEnabled", zodParsed.animationsEnabled);
  if (zodParsed.defaultRelativeDueDatesEnabled !== undefined) {
    store.set(
      "defaultRelativeDueDatesEnabled",
      zodParsed.defaultRelativeDueDatesEnabled
    );
  }
  store.set("reverseSorting", zodParsed.reverseSorting);
  store.set(
    "addToTopOfColumnButtonEnabled",
    zodParsed.addToTopOfColumnButtonEnabled
  );
  store.set(
    "displayColumnCardCountEnabled",
    zodParsed.displayColumnCardCountEnabled
  );
  if (typeof zodParsed.sidebarCollapsed === "boolean") {
    store.set("sidebarCollapsed", zodParsed.sidebarCollapsed);
  }
  // agentAccessEnabled is exported but never imported: a file must not be able to let agents in

  globalSettingsStore.loadSettings();
  theme.loadThemeSettings();

  await reportImport(files.missing, "pages.import.importSuccessFull");

  // Manual refresh
  router.go(0);
};

const importFromKanbanElectronFull = async () => {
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
    await message(t("pages.import.importErrorBadJson"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (parsedJson === null) return;

  let zodParsed = null;
  try {
    zodParsed = kanbanElectronJsonSchema.parse(parsedJson);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      console.error(String(error));
      return;
    }

    if (
      error.issues[0].code === "invalid_type" &&
      error.issues[0].path[0] === "boards" &&
      error.issues[0].received === "null"
    ) {
      return await message(t("pages.import.importErrorNoBoards"), {
        title: "Kanri",
        kind: "error",
      });
    }

    await message(t("pages.import.importErrorKanbanElectron"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (zodParsed === null) return;

  const convertedBoards: Array<Board> = [];
  zodParsed.boards.forEach((board) => {
    convertedBoards.push({
      columns: board.lists,
      id: board.id,
      title: board.title,
    });
  });
  forgetCardNumbers(convertedBoards); // numbered again on reload

  if (!(await saveImport([], convertedBoards, { replace: true }))) return;
  store.set("colors", zodParsed.colors);
  store.set("activeTheme", zodParsed.activeTheme);
  if (zodParsed.columnZoomLevel) {
    store.set("columnZoomLevel", zodParsed.columnZoomLevel);
  }

  globalSettingsStore.loadSettings();

  await message(t("pages.import.importSuccessPartial"), { kind: "info" });

  // Manual refresh
  router.go(0);
};

const importFromKanriBoard = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    multiple: true,
  });

  if (selected === null) return;

  const texts: string[] = [];
  for (const path of typeof selected === "string" ? [selected] : selected) {
    texts.push(await readTextFile(path));
  }
  await importBoards(texts);
};

const importBoardFolder = async () => {
  const picked = await pickExportFolder();
  if (picked) await importBoards([picked.text], picked.folder);
};

/** Adds one board per text. `folder` holds their attached files, if they have any. */
const importBoards = async (texts: string[], folder?: string) => {
  const imported: Array<Board> = [];

  for (const text of texts) {
    const result = await kanriParse(text);

    if (result === undefined) return;

    const taken = (id: string) => [...boardsStore.boards, ...imported].some((board) => board.id === id);

    if (taken(result.id)) {
      const confirmation = await ask(
        t("pages.import.importDuplicateBoard", { boardName: result.title }),
        { title: "Kanri", kind: "info" }
      );
      if (!confirmation) return;

      do result.id = generateUniqueID();
      while (taken(result.id));
      result.title = result.title + t("pages.import.duplicateSuffix");
    }

    imported.push(result);
  }

  if (imported.length === 0) return;

  const files = folder ? await copyImportedFiles(folder, imported) : nothingCopied;
  if (files === null) return;

  // The imported cards get fresh numbers after every number handed out, even one not saved yet.
  // Links between them follow them; links to other cards are dropped.
  const numbering = { after: await cardCounterFloor(), keepOtherLinks: false };
  if (!(await saveImport(files.copies, imported, { numbering }))) return;

  await reportImport(files.missing, "pages.import.importSuccessPartial");

  // Manual refresh
  router.go(0);
};

const kanriParse = async (textFile: string) => {
  if (!textFile) return;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(textFile);
  } catch (error) {
    console.error("Could not parse imported JSON;", error);
    await message(t("pages.import.importErrorBadJson"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (parsedJson === null) return;

  let zodParsed = null;
  try {
    zodParsed = kanriBoardSchema.parse(parsedJson);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      console.error(String(error));
      return;
    }

    console.error(error);
    if (
      error.issues[0].code === "invalid_type" &&
      error.issues[0].path[0] === "boards" &&
      error.issues[0].received === "null"
    ) {
      return await message(t("pages.import.importErrorNoBoards"), {
        title: "Kanri",
        kind: "error",
      });
    }

    await message(t("pages.import.importErrorGoodJsonFaultyData"), {
      title: "Kanri",
      kind: "error",
    });
  }
  if (zodParsed === null) return;

  return zodParsed; // numbered, with its links, once every file is read
};

const importFromTrelloBoard = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    multiple: true,
  });

  if (selected === null || selected.length === 0) return;

  const convertedBoards: Array<Board> = [];
  if (typeof selected === "string") {
    const result = await trelloParse(selected);

    if (result === undefined) return;

    convertedBoards.push(result);
  } else {
    for (let i = 0; i < selected.length; i++) {
      const result = await trelloParse(selected[i]);

      if (result === undefined) return;

      convertedBoards.push(result);
    }
  }

  if (convertedBoards.length === 0) return;

  if (!(await saveImport([], convertedBoards))) return;

  await message(t("pages.import.importSuccessPartial"), { kind: "info" });

  // Manual refresh
  router.go(0);
};

const trelloParse = async (board: string) => {
  const textFile = await readTextFile(board);
  if (!textFile) return;

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(textFile);
  } catch (error) {
    console.error("Could not parse imported JSON;", error);
    await message(t("pages.import.importErrorBadJson"), {
      title: "Kanri",
      kind: "error",
    });
    return undefined;
  }
  if (parsedJson === null) return undefined;

  let zodParsed: null | z.infer<typeof trelloJsonSchema> = null;
  try {
    zodParsed = trelloJsonSchema.parse(parsedJson);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      console.error(String(error));
      return;
    }

    console.error(error);
    if (
      error.issues[0].code === "invalid_type" &&
      error.issues[0].path[0] === "boards" &&
      error.issues[0].received === "null"
    ) {
      await message(t("pages.import.importErrorNoBoards"), {
        title: "Kanri",
        kind: "error",
      });
      return undefined;
    }

    await message(t("pages.import.importErrorTrello"), {
      title: "Kanri",
      kind: "error",
    });
    return undefined;
  }
  if (zodParsed === null) return undefined;

  const columns: Column[] = [];
  zodParsed.lists.forEach((column) => {
    if (column.closed === false) {
      columns.push({
        cards: [],
        id: column.id,
        title: column.name,
      });
    }
  });

  zodParsed.cards.forEach((card) => {
    const selectedCol = columns.filter((column) => {
      return column.id === card.idList;
    });

    if (selectedCol.length > 1 || selectedCol.length === 0) return undefined;

    const tasks: { finished: boolean; name: string }[] = [];

    if (card.idChecklists.length > 0) {
      card.idChecklists.forEach((checklistId) => {
        const checklist = zodParsed?.checklists.filter(
          (checklist) => checklist.id === checklistId
        )[0];

        if (checklist) {
          checklist.checkItems.forEach((checkItem) => {
            tasks.push({
              finished: checkItem.state === "complete" ? true : false,
              name: checkItem.name,
            });
          });
        }
      });
    }

    const tags: Array<Tag> = [];
    if (card.labels.length > 0) {
      card.labels.forEach((label) => {
        tags.push({
          id: label.id,
          text: label.name,
          color: cssColorStringToHex(label.color),
          style: `background-color: ${cssColorStringToHex(label.color)}`,
        });
      });
    }

    const kanriCard = {
      description: card.desc,
      id: card.id,
      name: card.name,
      tasks: tasks,
      tags: tags,
      dueDate: card.due,
      attachments: trelloLinks(card.attachments),
    };

    selectedCol[0].cards.push(kanriCard);
  });

  const globalTags: Board["globalTags"] = [];
  zodParsed.labels.forEach((label) => {
    if (label.name.length === 0) return;

    globalTags.push({
      id: label.id,
      text: label.name,
      color: cssColorStringToHex(label.color),
      style: `background-color: ${cssColorStringToHex(label.color)}`,
    });
  });

  const kanriBoard = {
    globalTags: globalTags,
    columns: columns,
    id: generateUniqueID(),
    lastEdited: new Date().toISOString(),
    title: zodParsed.name,
  };

  let kanriConvertedParsed = null;
  try {
    kanriConvertedParsed = kanriBoardSchema.parse(kanriBoard);
  } catch (error) {
    console.error(error);
    await message(t("pages.import.importErrorTrelloConversion"), {
      title: "Kanri",
      kind: "error",
    });
    return undefined;
  }
  if (kanriConvertedParsed === null) return undefined;

  return kanriConvertedParsed;
};

const importFromGithubProject = async () => {
  const selected = await open({
    filters: [
      {
        extensions: ["tsv"],
        name: "TSV File",
      },
    ],
    multiple: true,
  });

  const convertedBoards: Array<Board> = [];

  if (selected === null) return;

  const selectedFiles = Array.isArray(selected) ? selected : [selected];

  for (const file of selectedFiles) {
    const textFile = await readTextFile(file);
    if (!textFile) continue;

    const lines = textFile.split("\n");
    if (lines[0] !== "Title	URL	Assignees	Status	Labels") {
      await message(
        t("pages.import.importErrorGithub", {
          file,
          email: "support@kanriapp.com",
        }),
        { kind: "error" }
      );
      console.error(`Invalid GH Projects board file: ${file}`);
      continue;
    }

    const board: Board = {
      id: generateUniqueID(),
      title: (file.split(/[/\\]/).pop() || file).replace(/\.tsv$/, ""),
      columns: [],
      globalTags: [],
      lastEdited: new Date(),
    };

    // Skip the header row
    for (let i = 1; i < lines.length; i++) {
      const [title, url, , status, labels] = lines[i].split("\t");

      if (!title.trim()) continue;

      let column = board.columns.find((col) => col.title === status);
      if (!column) {
        column = {
          id: generateUniqueID(),
          title: status,
          cards: [],
        };
        board.columns.push(column);
      }

      const cardTags: Array<Tag> = [];
      if (labels) {
        const labelArray = labels.split(",");
        for (const label of labelArray) {
          const trimmedLabel = label.trim();

          if (!board.globalTags) board.globalTags = [];
          let tag = board.globalTags.find((t) => t.text === trimmedLabel);

          if (!tag) {
            tag = {
              id: generateUniqueID(),
              text: trimmedLabel,
            };
            board.globalTags.push(tag);
          }
          cardTags.push(tag);
        }
      }

      const card: Card = {
        id: generateUniqueID(),
        name: title.trim(),
        description: url ? url.trim() : "",
        tags: cardTags,
      };

      column.cards.push(card);
    }

    convertedBoards.push(board);
  }

  if (!(await saveImport([], convertedBoards))) return;
  await message(t("pages.import.importSuccessGithub"), { kind: "info" });

  // Manual refresh
  router.go(0);
};
</script>
