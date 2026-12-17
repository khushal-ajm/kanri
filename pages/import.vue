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

    <SettingGroup :title="$t('general.importAction')">
      <div class="px-5 py-4">
        <h3 class="font-medium">{{ $t("pages.import.importTabPartialHeading") }}</h3>
        <p class="text-dim text-[13px]">{{ $t("pages.import.importTabPartialSubtext") }}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="outline-button h-9 px-3" @click="importFromKanriBoard">
            {{ $t("pages.import.importOptionKanri") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" @click="importFromTrelloBoard">
            {{ $t("pages.import.importOptionTrello") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" @click="importFromGithubProject">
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
          <button type="button" class="outline-button h-9 px-3" @click="importFromKanriFull">
            {{ $t("pages.import.importOptionKanri") }}
          </button>
          <button type="button" class="outline-button h-9 px-3" @click="importFromKanbanElectronFull">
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
            <button type="button" class="outline-button h-9 px-3" :disabled="boards.length === 0">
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
                @select="exportSingleBoard(board.id)"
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
        <button type="button" class="outline-button h-9 px-3" @click="exportJSON()">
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
import { numberImportedCards } from "@/utils/cardLinks";
import {
  kanbanElectronJsonSchema,
  kanriBoardSchema,
  kanriJsonSchema,
  trelloJsonSchema,
} from "@/types/json-schemas";
import { PhCaretDown, PhWarning } from "@phosphor-icons/vue";
import { ask, message, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { useI18n } from "vue-i18n";
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { ZodError, z } from "zod";

const router = useRouter();

const store = useTauriStore().store;
const globalSettingsStore = useSettingsStore();
const boardsStore = useBoardsStore();
const theme = useThemeStore();

const { t } = useI18n();

const boards: Ref<Board[]> = ref([]);

onMounted(async () => {
  boards.value = ((await store.get("boards")) as Board[]) || [];
});

const exportJSON = async () => {
  const filePath = await save({
    defaultPath: `./${new Date().toISOString().slice(0, 10)}_kanri_data_export.json`,
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: t("pages.import.exportFullJsonDialogTitle"),
  });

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

  const fileContents = JSON.stringify(
    {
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
    },
    null,
    2
  );

  if (filePath == null) return;
  await writeTextFile(filePath, fileContents);

  await message(t("pages.import.exportFullJsonSuccessMessage"), {
    kind: "info",
  });
};

const exportSingleBoard = async (boardId: string) => {
  const filePath = await save({
    defaultPath: `./${new Date().toISOString().slice(0, 10)}_kanri_board_export_${boardId}.json`,
    filters: [
      {
        extensions: ["json"],
        name: "JSON File",
      },
    ],
    title: t("pages.import.exportPartialJsonDialogTitle"),
  });

  if (filePath == null) return;

  const boardToExport = boards.value.find((board) => board.id === boardId);

  if (!boardToExport) {
    await message(t("pages.import.exportPartialJsonErrorBoardNotFound"), {
      kind: "error",
    });
    return;
  }

  const fileContents = JSON.stringify(boardToExport, null, 2);

  await writeTextFile(filePath, fileContents);

  await message(t("pages.import.exportPartialJsonSuccessMessage"), {
    kind: "info",
  });
};

/**
 * Saves a card counter at least as high as any number handed out so far: in
 * this session (which may not be saved yet), on disk, or in an imported file.
 * Imported cards lose their numbers and are numbered after it on reload.
 */
const keepCardCounterAhead = async (imported = 0) => {
  const counter = Math.max(
    boardsStore.lastCardNumber,
    (await store.get<number>("lastCardNumber")) ?? 0,
    imported,
  );
  await store.set("lastCardNumber", counter);
  return counter;
};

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

  // Imported cards get fresh numbers, after any number handed out here or in the export, and their links follow them
  const after = await keepCardCounterAhead(zodParsed.lastCardNumber);
  await store.set("lastCardNumber", numberImportedCards(zodParsed.boards, after, { keepOtherLinks: true }));
  store.set("boards", zodParsed.boards);
  store.set("pins", zodParsed.pins);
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

  await message(t("pages.import.importSuccessFull"), { kind: "info" });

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

  store.set("boards", convertedBoards);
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

  const convertedBoards: Array<Board> = (await store.get("boards")) || [];
  const existingCount = convertedBoards.length;
  if (typeof selected === "string") {
    const result = await kanriParse(selected);

    if (result === undefined) return;

    const checkForDuplicates = convertedBoards.filter((board) => {
      return board.id === result.id;
    });

    if (checkForDuplicates.length !== 0) {
      const confirmation = await ask(
        t("pages.import.importDuplicateBoard", { boardName: result.title }),
        { title: "Kanri", kind: "info" }
      );
      if (!confirmation) {
        return;
      } else {
        result.id = generateUniqueID();
        while (convertedBoards.some((board) => board.id === result.id)) {
          result.id = generateUniqueID();
        }
        result.title = result.title + t("pages.import.duplicateSuffix");
      }
    }

    convertedBoards.push(result);
  } else {
    for (let i = 0; i < selected.length; i++) {
      const result = await kanriParse(selected[i]);

      if (result === undefined) return;

      const checkForDuplicates = convertedBoards.filter((board) => {
        return board.id === result.id;
      });

      if (checkForDuplicates.length !== 0) {
        const confirmation = await ask(
          t("pages.import.importDuplicateBoard", { boardName: result.title }),
          { title: "Kanri", kind: "info" }
        );

        if (!confirmation) {
          return;
        } else {
          result.id = generateUniqueID();
          while (convertedBoards.some((board) => board.id === result.id)) {
            result.id = generateUniqueID();
          }
          result.title = result.title + t("pages.import.duplicateSuffix");
        }
      }

      convertedBoards.push(result);
    }
  }

  if (convertedBoards.length === 0) return;

  // The imported cards get fresh numbers after every number handed out, even one not saved yet.
  // Links between them follow them; links to other cards are dropped.
  const imported = convertedBoards.slice(existingCount);
  const after = await keepCardCounterAhead();
  await store.set("lastCardNumber", numberImportedCards(imported, after, { keepOtherLinks: false }));
  await store.set("boards", convertedBoards);

  await message(t("pages.import.importSuccessPartial"), { kind: "info" });

  // Manual refresh
  router.go(0);
};

const kanriParse = async (board: string) => {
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

  const convertedBoards: Array<Board> = (await store.get("boards")) || [];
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

  await store.set("boards", convertedBoards);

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

  const convertedBoards: Array<Board> = (await store.get("boards")) || [];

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

  await store.set("boards", convertedBoards);
  await message(t("pages.import.importSuccessGithub"), { kind: "info" });

  // Manual refresh
  router.go(0);
};
</script>
