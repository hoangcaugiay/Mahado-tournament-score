<template>
  <img
    v-if="src"
    :src="src"
    :alt="altText"
    :title="altText"
    class="inline-block shrink-0 select-none object-contain"
    :class="sizeClass"
    draggable="false"
  />
  <span
    v-else
    class="inline-flex shrink-0 select-none items-center justify-center rounded border font-display font-bold uppercase tracking-wider"
    :class="[fallbackSizeClass, palette.badgeClass]"
    :title="altText"
    :aria-label="altText"
  >
    {{ size === 'xxs' ? shortLabel.slice(0, 2) : shortLabel }}
  </span>
</template>

<script setup lang="ts">
import { useFormatsStore } from '~/stores/formats';

const props = withDefaults(
  defineProps<{
    format?: string | null;
    size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg';
  }>(),
  {
    format: 'edison',
    size: 'sm',
  }
);

const formatsStore = useFormatsStore();

const src = computed(() => formatsStore.getFormatIconUrl(props.format));
const altText = computed(() => formatsStore.getFormatDisplayName(props.format));
const shortLabel = computed(() => formatsStore.getFormatShortLabel(props.format));
const palette = computed(() => formatsStore.getFormatPalette(props.format));

const sizeClass = computed(() => {
  switch (props.size) {
    case 'xxs':
      return 'h-3.5 w-3.5';
    case 'xs':
      return 'h-4 w-4';
    case 'md':
      return 'h-6 w-6';
    case 'lg':
      return 'h-7 w-7';
    case 'sm':
    default:
      return 'h-5 w-5';
  }
});

const fallbackSizeClass = computed(() => {
  switch (props.size) {
    case 'xxs':
      return 'h-3.5 w-3.5 overflow-hidden px-0 text-[7.5px] leading-none';
    case 'xs':
      return 'h-4 min-w-[16px] px-1 text-[9px] leading-none';
    case 'md':
      return 'h-6 min-w-[24px] px-1.5 text-[11px] leading-none';
    case 'lg':
      return 'h-7 min-w-[28px] px-2 text-xs leading-none';
    case 'sm':
    default:
      return 'h-5 min-w-[20px] px-1 text-[10px] leading-none';
  }
});
</script>
