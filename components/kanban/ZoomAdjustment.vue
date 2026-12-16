

<template>
  <div class="field flex h-[38px] items-center px-1">
    <button
      type="button"
      class="icon-button size-7 disabled:opacity-40"
      :aria-label="$t('components.kanban.zoomAdjustment.decreaseLevel')"
      :disabled="columnZoomLevel <= -1"
      @click="settings.setColumnZoomLevel(columnZoomLevel - 1)"
    >
      <PhMinus class="size-3.5" />
    </button>
    <button
      type="button"
      class="quiet-button h-7 w-14 text-[13px]"
      :title="$t('components.kanban.zoomAdjustment.reset')"
      @click="settings.setColumnZoomLevel(0)"
    >
      {{ columnZoomLevel * 50 + 100 }}%
    </button>
    <button
      type="button"
      class="icon-button size-7 disabled:opacity-40"
      :aria-label="$t('components.kanban.zoomAdjustment.increaseLevel')"
      :disabled="columnZoomLevel >= 2"
      @click="settings.setColumnZoomLevel(columnZoomLevel + 1)"
    >
      <PhPlus class="size-3.5" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { PhMinus, PhPlus } from "@phosphor-icons/vue";

const settings = useSettingsStore();
const { columnZoomLevel } = storeToRefs(settings);
</script>
