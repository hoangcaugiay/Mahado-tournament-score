<template>
  <div
    class="flex min-w-0 flex-col gap-2.5 rounded-xl border border-line bg-surface p-2.5 sm:gap-3 sm:p-3 lg:flex-row lg:items-center lg:justify-between"
  >
    <!-- Left: Month navigation + Today -->
    <div class="flex w-full min-w-0 flex-nowrap items-center justify-between gap-2 lg:w-auto lg:shrink-0 lg:justify-start">
      <div class="inline-flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg border border-line bg-base/70 p-0.5 sm:flex-initial">
        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-ink"
          aria-label="Tháng trước"
          title="Tháng trước"
          @click="emit('prev-month')"
        >
          <ChevronLeft class="h-4 w-4" />
        </button>

        <span
          class="min-w-0 flex-1 truncate px-1 text-center font-display text-sm font-bold uppercase tracking-wide tabular-nums text-ink sm:min-w-[132px] sm:flex-none sm:px-2 sm:text-base"
        >
          Tháng {{ paddedMonth }} / {{ year }}
        </span>

        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-ink"
          aria-label="Tháng sau"
          title="Tháng sau"
          @click="emit('next-month')"
        >
          <ChevronRight class="h-4 w-4" />
        </button>
      </div>

      <button
        type="button"
        class="inline-flex h-9 shrink-0 items-center rounded-lg border border-line-strong bg-elevated/60 px-2.5 text-xs font-semibold text-ink-soft transition-colors hover:border-accent/50 hover:bg-elevated hover:text-ink sm:px-3"
        @click="emit('today')"
      >
        Hôm nay
      </button>
    </div>

    <!-- Center: Tier + Format filter pills -->
    <div class="flex min-w-0 max-w-full flex-wrap items-center gap-2 border-t border-line pt-2 lg:border-t-0 lg:pt-0">
      <div
        class="flex min-w-0 max-w-full flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Lọc theo ngạch giải đấu"
      >
        <button
          v-for="pill in tierPills"
          :key="pill.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors duration-100 sm:px-3 sm:py-1.5 sm:text-xs"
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

      <span class="hidden h-4 w-px bg-line xl:inline-block" aria-hidden="true"></span>

      <div
        class="flex min-w-0 max-w-full flex-wrap items-center gap-1 rounded-xl border border-line bg-base/60 p-0.5 sm:rounded-full"
        role="group"
        aria-label="Lọc theo format giải đấu"
      >
        <button
          v-for="fp in formatPills"
          :key="fp.value"
          type="button"
          class="inline-flex h-8 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors duration-100 sm:h-7"
          :class="[
            fp.value === 'all' ? 'px-2.5' : 'px-2',
            formatFilter === fp.value
              ? fp.activeClass
              : 'border-transparent text-muted opacity-70 hover:border-line hover:bg-elevated/50 hover:text-ink hover:opacity-100',
          ]"
          :aria-pressed="formatFilter === fp.value"
          :aria-label="fp.value === 'all' ? fp.label : `Format ${fp.label}`"
          :title="fp.value === 'all' ? fp.label : `Format ${fp.label}`"
          @click="emit('update:formatFilter', fp.value)"
        >
          <span v-if="fp.value === 'all'">{{ fp.label }}</span>
          <FormatIcon v-else :format="fp.value" size="xs" />
        </button>
      </div>
    </div>

    <!-- Right: Export / Admin Import & Create -->
    <div class="flex w-full min-w-0 flex-wrap items-center justify-start gap-2 border-t border-line pt-2 lg:w-auto lg:justify-end lg:border-t-0 lg:pt-0">
      <!-- Public Export Modal Trigger -->
      <button
        type="button"
        class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated/60 px-2.5 text-xs font-semibold text-ink-soft transition-colors duration-100 hover:border-accent/50 hover:bg-elevated hover:text-ink sm:px-3"
        @click="emit('export')"
      >
        <Download class="h-3.5 w-3.5" />
        <span>Export</span>
      </button>

      <!-- Admin-only Import & Create -->
      <div v-if="isAdmin" class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated/60 px-2.5 text-xs font-semibold text-ink transition-colors duration-100 hover:border-accent/50 hover:bg-elevated sm:px-3"
          @click="emit('import')"
        >
          <Upload class="h-3.5 w-3.5 text-accent" />
          <span>Import</span>
        </button>

        <button
          type="button"
          class="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white shadow-sm transition-colors duration-100 hover:bg-accent-hover dark:text-zinc-950 sm:px-3.5"
          @click="emit('create')"
        >
          <Plus class="h-4 w-4" />
          <span>Thêm giải mới</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, Download, Plus, Upload } from 'lucide-vue-next';
import { useFormatsStore } from '~/stores/formats';
import type { CalendarTierFilter } from '~/utils/calendar';
import type { TournamentFormatFilter } from '~/types';

const formatsStore = useFormatsStore();

const props = withDefaults(
  defineProps<{
    year: number;
    month: number;
    tierFilter: CalendarTierFilter;
    formatFilter?: TournamentFormatFilter;
    isAdmin: boolean;
  }>(),
  {
    formatFilter: 'all',
  }
);

const emit = defineEmits<{
  'prev-month': [];
  'next-month': [];
  today: [];
  'update:tierFilter': [value: CalendarTierFilter];
  'update:formatFilter': [value: TournamentFormatFilter];
  create: [];
  import: [];
  export: [];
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

const formatPills = computed(() => [
  {
    value: 'all' as TournamentFormatFilter,
    label: 'Tất cả',
    activeClass:
      'border-accent/60 bg-accent/15 text-accent shadow-sm ring-1 ring-accent/25 opacity-100',
  },
  ...formatsStore.activeFormats.map((fmt) => ({
    value: fmt.slug as TournamentFormatFilter,
    label: fmt.name,
    activeClass: formatsStore.getFormatPalette(fmt.slug).activeTabClass,
  })),
]);
</script>
