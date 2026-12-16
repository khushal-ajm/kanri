

<template>
  <Modal :title="$t('modals.renameBoard.title')" @closeModal="$emit('closeModal')">
    <template #content>
      <form @submit.prevent="rename">
        <label class="mb-1.5 block font-semibold" :for="id">{{ $t("modals.renameBoard.name") }}</label>
        <input
          :id="id"
          v-model="name"
          data-autofocus
          class="field h-11 w-full px-3"
          maxlength="500"
          :placeholder="$t('modals.renameBoard.placeholder')"
          type="text"
          @focus="($event.target as HTMLInputElement).select()"
        >
        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="quiet-button h-9 px-3" @click="$emit('closeModal')">
            {{ $t("general.cancelAction") }}
          </button>
          <button type="submit" class="primary-button h-9 px-4">{{ $t("general.renameAction") }}</button>
        </div>
      </form>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Board } from "@/types/kanban-types";
import emitter from "@/utils/emitter";

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "renameBoard", boardId: string, newBoardName: string): void;
}>();

const id = useId();
const name = ref("");
const boardId = ref("");

const onOpen = ({ board }: { board: Board }) => {
  name.value = board.title;
  boardId.value = board.id;
};
onMounted(() => emitter.on("openBoardRenameModal", onOpen));
onBeforeUnmount(() => emitter.off("openBoardRenameModal", onOpen));

const rename = () => {
  if (!name.value.trim()) return;
  emit("renameBoard", boardId.value, name.value.trim());
  emit("closeModal");
};
</script>
