

<template>
  <Modal :title="$t('components.sidebar.help')" panel-class="modal-default w-[38rem]" @closeModal="$emit('closeModal')">
    <template #content>
      <h2 class="mb-1 font-semibold">{{ $t("modals.help.shortcuts") }}</h2>
      <ul>
        <li v-for="shortcut in shortcuts" :key="shortcut.text" class="shortcut">
          <span>{{ shortcut.text }}</span>
          <span class="flex shrink-0 gap-1">
            <kbd v-for="key in shortcut.keys" :key="key">{{ key }}</kbd>
          </span>
        </li>
      </ul>

      <h2 class="mb-2 mt-6 font-semibold">{{ $t("modals.help.support") }}</h2>
      <div class="flex flex-wrap gap-2">
        <a v-for="link in LINKS" :key="link.url" :href="link.url" target="_blank" class="outline-button h-9 px-3">
          <component :is="link.icon" class="size-[18px]" />
          {{ $t(link.label) }}
        </a>
      </div>

      <h2 class="mb-1 mt-6 font-semibold">{{ $t("modals.help.creditsTitle") }}</h2>
      <div class="text-dim flex flex-col gap-1.5 text-[13px]">
        <p>{{ $t("modals.help.creditsText1") }}</p>
        <p>{{ $t("modals.help.creditsText2") }}</p>
        <p>{{ $t("modals.help.copyrights", { email: "hello@trobo.dev" }) }}</p>
        <p>
          Kanri
          {{
            $t("modals.help.version", {
              major: versionInfo.buildMajor,
              minor: versionInfo.buildMinor,
              revision: versionInfo.buildRevision,
            })
          }}
          ·
          <NuxtLink class="text-link" to="/licenses" @click="$emit('closeModal')">
            {{ $t("modals.help.thirdPartyLicenseNotices") }}
          </NuxtLink>
        </p>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { IconDiscord, IconGithub } from "#components";
import { isMac } from "@/utils/platform";
import versionInfo from "@/version_info.json";
import { PhBookOpen } from "@phosphor-icons/vue";

defineEmits<{
  (e: "closeModal"): void;
}>();

const { t } = useI18n();

const LINKS = [
  { label: "modals.help.docs", url: "https://www.kanriapp.com/getting-started/faq", icon: PhBookOpen },
  { label: "modals.help.github", url: "https://github.com/trobonox/kanri/issues", icon: IconGithub },
  { label: "modals.help.discord", url: "https://discord.gg/AVqHrvxB9C", icon: IconDiscord },
];

const mac = isMac();
const modifier = mac ? "⌘" : "Ctrl";

// Some translations still start with "- ", from when each key stood before its text
const text = (key: string) => t(`modals.help.${key}`).replace(/^(\(.*?\)\s*)?-\s*/, "");

const shortcuts = computed(() => [
  { keys: [modifier, "K"], text: text("ctrl+k") },
  { keys: [modifier, "F"], text: text("ctrl+f") },
  { keys: [modifier, "B"], text: text("ctrl+b") },
  { keys: [modifier, "N"], text: text("ctrl+n") },
  { keys: [modifier, "T"], text: text("ctrl+t") },
  { keys: [modifier, "D"], text: text("ctrl+d") },
  { keys: [modifier, "Z"], text: text("ctrl+z") },
  { keys: [modifier, mac ? "⌥" : "Alt", "←", "→"], text: text("ctrl+alt+<>") },
  { keys: [modifier, "+", "−"], text: text("ctrl++-") },
  { keys: ["F1"], text: text("f1") },
]);
</script>

<style scoped>
.shortcut {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 0;
  border-bottom: 1px solid var(--border);
  color: var(--text-mid);
}

.shortcut:last-child {
  border-bottom: 0;
}
</style>
