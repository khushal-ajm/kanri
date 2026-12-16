

<template>
  <Modal :title="title || $t('modals.confirmation.sure')" @closeModal="$emit('closeModal')" @enterKeyPressed="confirm">
    <template #content>
      <p class="text-dim-2 [overflow-wrap:anywhere]">{{ text }}</p>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" class="quiet-button h-9 px-3" @click="$emit('closeModal')">
          {{ closeButtonText || $t("modals.confirmation.negative") }}
        </button>
        <button type="button" data-autofocus class="danger-button h-9 px-4" @click="confirm">
          {{ confirmButtonText || $t("modals.confirmation.positive") }}
        </button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import emitter from "@/utils/emitter";

const props = defineProps<{
  closeButtonText?: string;
  confirmButtonText?: string;
  description?: string;
  title?: string;
}>();

const emit = defineEmits<{
  (e: "closeModal"): void;
  (e: "confirmAction", boardId?: string): void;
}>();

const boardId = ref("");
const text = ref(props.description ?? "");

const onBoardDelete = (params: { description: string; id: string }) => {
  boardId.value = params.id;
  text.value = params.description;
};
const onDescription = (params: { description: string }) => {
  text.value = params.description;
};

onMounted(() => {
  emitter.on("openBoardDeleteModal", onBoardDelete);
  emitter.on("openModalWithCustomDescription", onDescription);
});

onBeforeUnmount(() => {
  emitter.off("openBoardDeleteModal", onBoardDelete);
  emitter.off("openModalWithCustomDescription", onDescription);
});

const confirm = () => {
  emit("confirmAction", boardId.value);
  emit("closeModal");
};
</script>
