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
  <section class="flex flex-col gap-1.5" :aria-label="$t('modals.editCard.taskTitle')">
    <div class="flex items-center gap-3">
      <h3 class="font-semibold">{{ $t("modals.editCard.taskTitle") }}</h3>
      <template v-if="tasks.length > 0">
        <div
          class="progress"
          role="progressbar"
          :aria-label="$t('modals.editCard.taskTitle')"
          :aria-valuenow="finishedCount"
          aria-valuemin="0"
          :aria-valuemax="tasks.length"
        >
          <div :style="{ transform: `scaleX(${finishedCount / tasks.length})` }" />
        </div>
        <span class="text-dim text-[13px]">
          {{ $t("modals.editCard.taskProgress", { finished: finishedCount, total: tasks.length }) }}
        </span>
      </template>
    </div>

    <Container
      v-if="tasks.length > 0"
      class="task-list"
      drag-class="cursor-grabbing"
      drag-handle-selector=".task-drag"
      non-drag-area-selector=".no-drag"
      lock-axis="y"
      orientation="vertical"
      :get-child-payload="(index: number) => tasks[index]"
      @drop="(result: object) => $emit('update', applyDrag(tasks, result))"
    >
      <Draggable v-for="(task, index) in tasks" :key="task.id ?? index" class="task-drag">
        <div class="task">
          <input
            type="checkbox"
            class="checkbox no-drag mt-[9px] shrink-0"
            :aria-label="task.name"
            :checked="task.finished"
            @change="change(index, { finished: !task.finished })"
          >
          <input
            v-if="editingIndex === index"
            v-model="editedName"
            v-focus
            class="field no-drag my-0.5 min-w-0 flex-1 px-2 py-1"
            :aria-label="$t('modals.editCard.taskName')"
            :spellcheck="!settings.disableSpellcheck"
            maxlength="1000"
            type="text"
            @blur="afterClick(saveName)"
            @keydown.enter="saveName"
          >
          <template v-else>
            <button
              type="button"
              class="task-name"
              :class="{ 'is-finished': task.finished }"
              :title="$t('modals.editCard.taskRename')"
              @click="startEditing(index)"
            >
              {{ task.name }}
            </button>
            <button
              type="button"
              class="icon-button task-delete no-drag mt-[3px] size-7"
              :aria-label="$t('modals.editCard.taskDelete', { taskName: task.name })"
              @click="$emit('update', tasks.filter((_, i) => i !== index))"
            >
              <PhX class="size-4" />
            </button>
          </template>
        </div>
      </Draggable>
    </Container>

    <div v-if="adding" class="flex h-[34px] items-center gap-[11px]">
      <PhPlus class="text-dim size-[17px] shrink-0" />
      <input
        ref="newTaskInput"
        v-model="newName"
        v-focus
        class="field min-w-0 flex-1 px-2 py-1"
        :aria-label="$t('modals.editCard.newTaskPlaceholder')"
        :placeholder="$t('modals.editCard.newTaskPlaceholder')"
        :spellcheck="!settings.disableSpellcheck"
        maxlength="1000"
        type="text"
        @blur="afterClick(finishAdding)"
        @keydown.enter="!$event.isComposing && addTask()"
      >
    </div>
    <button v-else type="button" class="add-task" @click="adding = true">
      <PhPlus class="size-[17px]" />{{ $t("modals.editCard.taskAdd") }}
    </button>
  </section>
</template>

<script setup lang="ts">
import type { Task } from "@/types/kanban-types";
import { applyDrag } from "@/utils/drag-n-drop";
import { generateUniqueID } from "@/utils/idGenerator";
import { PhPlus, PhX } from "@phosphor-icons/vue";
//@ts-expect-error library has no types
import { Container, Draggable } from "vue3-smooth-dnd";

const props = defineProps<{ tasks: Task[] }>();
const emit = defineEmits<{ update: [tasks: Task[]] }>();

const settings = useSettingsStore();
const afterClick = useAfterClick();

const finishedCount = computed(() => props.tasks.filter((task) => task.finished).length);

const change = (index: number, changes: Partial<Task>) =>
  emit("update", props.tasks.map((task, i) => (i === index ? { ...task, ...changes } : task)));

const editingIndex = ref(-1);
const editedName = ref("");

const startEditing = (index: number) => {
  editedName.value = props.tasks[index]!.name;
  editingIndex.value = index;
};

const saveName = () => {
  const index = editingIndex.value;
  if (index === -1) return;
  editingIndex.value = -1;
  if (/\S/.test(editedName.value)) change(index, { name: editedName.value });
};

const adding = ref(false);
const newName = ref("");

// The field stays open, so several tasks can be typed in a row
const addTask = () => {
  if (!/\S/.test(newName.value)) return;
  emit("update", [...props.tasks, { id: generateUniqueID(), name: newName.value.trim(), finished: false }]);
  newName.value = "";
};

const finishAdding = () => {
  addTask();
  adding.value = false;
};

// Tasks saved by old versions can lack an ID
if (props.tasks.some((task) => !task.id)) {
  emit("update", props.tasks.map((task) => ({ ...task, id: task.id ?? generateUniqueID() })));
}
</script>

<style scoped>
.progress {
  flex: 1;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background-color: var(--border);
}

.progress > div {
  height: 100%;
  background-color: var(--accent);
  transform-origin: left;
  transition: transform var(--motion-medium) ease-out;
}

.task-list.smooth-dnd-container.vertical {
  min-height: 0 !important;
}

.task-list.smooth-dnd-container.vertical > :deep(.smooth-dnd-draggable-wrapper) {
  overflow: visible;
}

.task {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  min-height: 34px;
}

.task-name {
  flex: 1;
  min-width: 0;
  padding: 7px 0;
  line-height: 20px;
  overflow-wrap: anywhere;
  text-align: left;
  cursor: text;
}

.task-name.is-finished {
  color: var(--text-dim);
  text-decoration: line-through;
}

.task-delete {
  opacity: 0;
}

.task:hover .task-delete,
.task:focus-within .task-delete {
  opacity: 1;
}

.add-task {
  display: flex;
  align-items: center;
  align-self: flex-start;
  gap: 10px;
  height: 34px;
  margin-left: -8px;
  padding: 0 10px 0 8px;
  border-radius: 8px;
  color: var(--text-dim);
}

.add-task:hover {
  background-color: var(--menu-hover);
}
</style>
