

<template>
  <Modal :title="$t('modals.cardTags.title')" @closeModal="$emit('closeModal')">
    <template #content>
      <p class="text-dim-2 mb-4">
        {{ tags.length > 0 ? $t("modals.cardTags.description") : $t("modals.cardTags.empty") }}
      </p>
      <ul v-if="tags.length > 0" class="flex flex-col gap-2" :aria-label="$t('modals.cardTags.tagListTitle')">
        <KanbanTagEdit
          v-for="tag in tags"
          :key="tag.id"
          :tag="tag"
          @setTagColor="(color) => $emit('setTagColor', tag.id, color)"
          @removeTag="$emit('removeTag', tag.id)"
          @updateTagName="(name) => $emit('updateTagName', tag.id, name)"
        />
      </ul>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import type { Tag } from "@/types/kanban-types";

defineEmits(["closeModal", "setTagColor", "removeTag", "updateTagName"]);

defineProps<{
  tags: Array<Tag>;
}>();
</script>
