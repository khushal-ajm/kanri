

<template>
  <div class="px-5 py-3.5">
    <h3 class="mb-2 font-medium">{{ $t("pages.settings.customThemeEditorHeading") }}</h3>
    <div class="grid gap-x-8 gap-y-1 sm:grid-cols-2">
      <div v-for="(label, key) in COLORS" :key="key" class="flex h-11 items-center gap-2">
        <span class="text-dim-2 min-w-0 flex-1 truncate">{{ $t(label) }}</span>
        <HexColorInput :aria-label="$t(label)" :model-value="colors[key]" @update:model-value="(color) => setColor(key, color)" />
        <input
          class="color-input"
          type="color"
          :aria-label="$t(label)"
          :value="colors[key]"
          @input="setColor(key, ($event.target as HTMLInputElement).value)"
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mixHex } from "@/utils/contrast";
import { dark } from "@/utils/themes";

const COLORS = {
  accent: "components.customThemeEditor.optionAccentColor",
  text: "components.customThemeEditor.optionPrimaryTextColor",
  textButtons: "components.customThemeEditor.optionButtonTextColor",
  bgPrimary: "components.customThemeEditor.optionPrimaryBackgroundColor",
  elevation1: "components.customThemeEditor.option1stElevationColor",
  elevation2: "components.customThemeEditor.option2ndElevationColor",
  elevation3: "components.customThemeEditor.option3rdElevationColor",
};

const theme = useThemeStore();
const colors = computed(() => theme.savedCustomTheme ?? dark);

const setColor = (key: keyof typeof COLORS, color: string) => {
  // Ignore the code while it is only partly typed
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;

  const next = { ...colors.value, [key]: color };
  next.accentDarker = mixHex(next.accent, "#000000", 0.85);
  next.textD1 = next.textD2 = mixHex(next.text, next.bgPrimary, 0.8);
  next.textD3 = next.textD4 = mixHex(next.text, next.bgPrimary, 0.6);
  theme.setTheme("custom", next);
};
</script>
