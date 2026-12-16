

<template>
  <li class="flex items-center gap-2">
    <input
      class="color-input"
      type="color"
      :aria-label="$t('modals.cardTags.color', { tagName: tag.text })"
      :value="savedColorToHex(tag.color) ?? '#888888'"
      @change="$emit('setTagColor', ($event.target as HTMLInputElement).value)"
    >
    <input
      v-model="name"
      class="field h-9 min-w-0 flex-1 px-3"
      :aria-label="$t('modals.cardTags.name')"
      maxlength="200"
      type="text"
      @blur="save"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    >
    <button
      type="button"
      class="icon-button size-9"
      :aria-label="$t('modals.cardTags.delete', { tagName: tag.text })"
      :title="$t('general.deleteAction')"
      @click="$emit('removeTag')"
    >
      <PhTrash class="size-4" />
    </button>
  </li>
</template>

<script setup lang="ts">
import type { Tag } from "@/types/kanban-types";
import { savedColorToHex } from "@/utils/tint";
import { PhTrash } from "@phosphor-icons/vue";

const props = defineProps<{
  tag: Tag;
}>();

const emit = defineEmits<{
  setTagColor: [color: string];
  removeTag: [];
  updateTagName: [name: string];
}>();

const name = ref(props.tag.text);

const save = () => {
  const text = name.value.trim();
  if (!text) name.value = props.tag.text;
  else if (text !== props.tag.text) emit("updateTagName", text);
};
</script>
