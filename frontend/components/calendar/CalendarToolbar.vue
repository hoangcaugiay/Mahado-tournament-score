<template>
  <div
    class="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 lg:flex-row lg:items-center lg:justify-between"
  >
    <!-- Left: Month navigation + Today -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="inline-flex items-center gap-1 rounded-lg border border-line bg-base/70 p-0.5">
        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-ink"
          aria-label="Tháng trước"
          title="Tháng trước"
          @click="emit('prev-month')"
        >
          <ChevronLeft class="h-4 w-4" />
        </button>

        <span
          class="min-w-[132px] px-2 text-center font-display text-base font-bold uppercase tracking-wide tabular-nums text-ink"
        >
          Tháng {{ paddedMonth }} / {{ year }}
        </span>

        <button
          type="button"
          class="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-ink"
          aria-label="Tháng sau"
          title="Tháng sau"
          @click="emit('next-month')"
        >
          <ChevronRight class="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        class="inline-flex h-9 items-center rounded-lg border border-line-strong bg-elevated/60 px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-accent/50 hover:bg-elevated hover:text-ink"
        @click="emit('today')"
      >
        Hôm nay
      </button>
    </div>

    <!-- Center: Tier filter pills -->
    <div
      class="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Lọc theo ngạch giải đấu"
    >
      <button
        v-for="pill in tierPills"
        :key="pill.value"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150"
        :class="
          tierFilter === pill.value
            ? pill.activeClass
            : 'border-line bg-base/60 text-ink-soft hover:border-line-strong hover:bg-elevated/60 hover:text-ink'
        "
        :aria-pressed="tierFilter === pill.value"
        @click="emit('update:tierFilter', pill.value)"
      >
        <span
          v-if="pill.dotClass"
          class="h-2 w-2 shrink-0 rounded-full"
          :class="pill.dotClass"
          aria-hidden="true"
        ></span>
        <span>{{ pill.label }}</span>
      </button>
    </div>

    <!-- Right: Admin-only create button -->
    <div v-if="isAdmin" class="flex items-center justify-end">
      <button
        type="button"
        class="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover dark:text-zinc-950"
        @click="emit('create')"
      >
        <Plus class="h-4 w-4" />
        <span>Thêm giải mới</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, Plus } from 'lucide-vue-next';
import type { CalendarTierFilter } from '~/utils/calendar';

const props = defineProps<{
  year: number;
  month: number;
  tierFilter: CalendarTierFilter;
  isAdmin: boolean;
}>();

const emit = defineEmits<{
  'prev-month': [];
  'next-month': [];
  today: [];
  'update:tierFilter': [value: CalendarTierFilter];
  create: [];
}>();

const paddedMonth = computed(() => String(props.month).padStart(2, '0'));

const tierPills: Array<{
  value: CalendarTierFilter;
  label: string;
  dotClass?: string;
  activeClass: string;
}> = [
  {
    value: 'all',
    label: 'Tất cả',
    activeClass:
      'border-accent bg-accent text-white font-semibold shadow-sm dark:text-zinc-950',
  },
  {
    value: 'weekly',
    label: 'Weekly / Local',
    dotClass: 'bg-sky-400',
    activeClass:
      'border-sky-500/50 bg-sky-500/15 text-sky-700 font-semibold dark:text-sky-300',
  },
  {
    value: 'monthly',
    label: 'Monthly Cup',
    dotClass: 'bg-purple-400',
    activeClass:
      'border-purple-500/50 bg-purple-500/15 text-purple-700 font-semibold dark:text-purple-300',
  },
  {
    value: 'special',
    label: 'Championship',
    dotClass: 'bg-yellow-500',
    activeClass:
      'border-yellow-500/50 bg-yellow-500/15 text-yellow-700 font-semibold dark:text-yellow-300',
  },
];
</script>
