

<template>
  <Modal
    :title="
      $t('modals.changelog.title', {
        major: versionInfo.buildMajor,
        minor: versionInfo.buildMinor,
        revision: versionInfo.buildRevision,
      })
    "
    panel-class="modal-default w-[36rem]"
    @closeModal="$emit('closeModal')"
  >
    <template #content>
      <p class="text-dim-2">
        {{ $t("modals.changelog.welcome") }}
        <a class="text-link" href="https://discord.gg/AVqHrvxB9C" target="_blank">{{
          $t("modals.changelog.welcomeLink")
        }}</a>
      </p>
      <h2 class="mb-2 mt-5 font-semibold">{{ $t("modals.changelog.changes") }}</h2>
      <ul class="text-dim-2 flex list-disc flex-col gap-1.5 pl-5">
        <li>{{ $t("modals.changelog.changeItem1") }}</li>
        <li>{{ $t("modals.changelog.changeItem2") }}</li>
        <li>{{ $t("modals.changelog.changeItem3") }}</li>
        <li>{{ $t("modals.changelog.changeItem4") }}</li>
      </ul>
      <div class="mt-6 flex justify-end">
        <button type="button" data-autofocus class="primary-button h-9 px-4" @click="$emit('closeModal')">
          {{ $t("general.closeAction") }}
        </button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import versionInfo from "@/version_info.json";

defineEmits<{
  (e: "closeModal"): void;
}>();
</script>
