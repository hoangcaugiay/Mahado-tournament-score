<template>
  <span
    class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-elevated/60 px-2 py-0.5 text-xs font-medium"
    :class="config.text"
  >
    <span class="h-1.5 w-1.5 rounded-full" :class="config.dot"></span>
    {{ config.label }}
  </span>
</template>

<script setup lang="ts">
import type { SeasonStatus, TournamentStatus } from '~/types';

const props = defineProps<{
  status: SeasonStatus | TournamentStatus | string;
}>();

const config = computed(() => {
  switch (props.status) {
    case 'active':
    case 'ongoing':
      return { label: 'Đang diễn ra', text: 'text-win', dot: 'bg-win' };
    case 'upcoming':
      return { label: 'Sắp diễn ra', text: 'text-accent', dot: 'bg-accent' };
    case 'completed':
    case 'ended':
      return { label: 'Đã kết thúc', text: 'text-muted', dot: 'bg-muted' };
    default:
      return { label: props.status || 'Không rõ', text: 'text-muted', dot: 'bg-muted' };
  }
});
</script>
