<template>
  <ClientOnly>
    <div
      class="inline-flex h-8 items-center rounded-lg border border-line bg-surface p-0.5"
      role="group"
      aria-label="Chế độ giao diện"
    >
      <button
        v-for="opt in options"
        :key="opt.value"
        type="button"
        class="grid h-7 w-7 place-items-center rounded-md transition-colors duration-150"
        :class="
          preference === opt.value
            ? 'bg-elevated text-accent'
            : 'text-muted hover:text-ink'
        "
        :title="opt.label"
        :aria-label="opt.label"
        :aria-pressed="preference === opt.value"
        @click="setPreference(opt.value)"
      >
        <component :is="opt.icon" class="h-3.5 w-3.5" />
      </button>
    </div>
    <template #fallback>
      <div class="h-8 w-[90px] rounded-lg border border-line bg-surface"></div>
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
import { Monitor, Moon, Sun } from 'lucide-vue-next';
import type { ColorModePreference } from '~/composables/useColorMode';

const { preference, setPreference } = useColorMode();

const options: Array<{ value: ColorModePreference; label: string; icon: any }> = [
  { value: 'light', label: 'Giao diện sáng', icon: Sun },
  { value: 'dark', label: 'Giao diện tối', icon: Moon },
  { value: 'system', label: 'Theo hệ thống', icon: Monitor },
];
</script>
