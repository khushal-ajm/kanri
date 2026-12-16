

<template>
  <div class="relative">
    <select
      v-bind="$attrs"
      class="field h-[38px] w-56 cursor-pointer appearance-none pl-3 pr-9"
      :value="locale"
      @change="setLang(($event.target as HTMLSelectElement).value as typeof locale)"
    >
      <option v-for="option in locales" :key="option.code" :value="option.code">{{ option.name }}</option>
    </select>
    <PhCaretDown class="text-dim pointer-events-none absolute right-3 top-3 size-3.5" />
  </div>
</template>

<script setup lang="ts">
import { PhCaretDown } from "@phosphor-icons/vue";

defineOptions({ inheritAttrs: false });

const { locale, locales, setLocale, setLocaleCookie } = useI18n();
const settings = useSettingsStore();

const setLang = (newLocale: typeof locale.value) => {
  setLocale(newLocale);
  setLocaleCookie(newLocale);
  settings.setLocale(newLocale);
};
</script>
