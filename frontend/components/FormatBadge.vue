<template>
  <span
    class="inline-flex items-center justify-center rounded-md border transition-colors"
    :class="[
      size === 'xs' ? 'min-h-[20px] min-w-[20px] p-0.5' : 'min-h-[24px] min-w-[24px] p-0.5',
      palette.badgeClass,
    ]"
    :title="`Format ${label}`"
    :aria-label="`Format ${label}`"
  >
    <FormatIcon :format="normalized" :size="size === 'xs' ? 'xs' : 'sm'" />
  </span>
</template>

<script setup lang="ts">
import { useFormatsStore } from '~/stores/formats';
import { normalizeTournamentFormat } from '~/utils/format';

const props = withDefaults(
  defineProps<{
    format?: string | null;
    size?: 'xs' | 'sm';
  }>(),
  {
    format: 'edison',
    size: 'sm',
  }
);

const formatsStore = useFormatsStore();

const normalized = computed(() => normalizeTournamentFormat(props.format));
const label = computed(() => formatsStore.getFormatDisplayName(normalized.value));
const palette = computed(() => formatsStore.getFormatPalette(normalized.value));
</script>
