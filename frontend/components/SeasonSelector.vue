<template>
  <div class="relative min-w-0 w-full">
    <select
      :value="modelValue"
      :disabled="disabled || seasons.length === 0"
      class="mahado-input min-w-0 max-w-full cursor-pointer appearance-none truncate pr-9 text-[13px] font-medium disabled:opacity-50"
      @change="onChange"
    >
      <option v-if="allowAll" value="">Tất cả mùa giải</option>
      <option v-if="seasons.length === 0" value="">Chưa có mùa giải</option>
      <option
        v-for="season in seasons"
        :key="season.documentId"
        :value="season.documentId"
      >
        {{ season.name }} ({{ statusLabel(season.status) }})
      </option>
    </select>
    <ChevronDown
      class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
    />
  </div>
</template>

<script setup lang="ts">
import { ChevronDown } from 'lucide-vue-next';
import type { Season } from '~/types';

defineProps<{
  seasons: Season[];
  modelValue: string;
  allowAll?: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

function onChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value);
}

function statusLabel(status: string) {
  if (status === 'active') return 'Đang diễn ra';
  if (status === 'upcoming') return 'Sắp diễn ra';
  return 'Đã kết thúc';
}
</script>
