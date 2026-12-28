<template>
  <div class="rounded-xl border border-line bg-surface p-3 sm:p-4">
    <!-- Weekday Header: Monday-first (T2 -> CN) -->
    <div class="mb-2 grid grid-cols-7 gap-1.5">
      <div
        v-for="label in WEEKDAY_LABELS"
        :key="label"
        class="rounded-md bg-base/75 py-1.5 text-center font-display text-xs font-bold uppercase tracking-wider text-muted"
      >
        {{ label }}
      </div>
    </div>

    <!-- Month Day Grid -->
    <div class="grid grid-cols-7 gap-1.5">
      <div
        v-for="cell in cells"
        :key="cell.dateKey"
        role="button"
        tabindex="0"
        :aria-label="`Ngày ${cell.dateKey}`"
        :aria-pressed="cell.dateKey === selectedDateKey"
        class="group relative flex min-h-[88px] cursor-pointer flex-col justify-between rounded-lg border p-1.5 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[108px] sm:p-2"
        :class="cellClasses(cell)"
        @click="emit('select-date', cell.dateKey)"
        @keydown.enter.prevent="emit('select-date', cell.dateKey)"
        @keydown.space.prevent="emit('select-date', cell.dateKey)"
      >
        <!-- Top row: Day number + Today / Completed indicator -->
        <div class="flex items-start justify-between gap-1">
          <span
            class="text-xs font-semibold leading-none tabular-nums sm:text-sm"
            :class="
              cell.dateKey === selectedDateKey || cell.isToday
                ? 'text-accent'
                : cell.isCurrentMonth
                  ? 'text-ink'
                  : 'text-muted'
            "
          >
            {{ cell.dayNumber }}
          </span>

          <div class="flex items-center gap-1">
            <CheckCircle2
              v-if="isCompletedOnlyDay(cell.dateKey)"
              class="h-3.5 w-3.5 shrink-0 text-muted"
              title="Tất cả giải trong ngày đã kết thúc"
            />
            <span
              v-if="cell.isToday"
              class="rounded-full border border-accent/40 bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-accent"
            >
              Hôm nay
            </span>
          </div>
        </div>

        <!-- Middle: Tournament pills (max 2) + overflow counter -->
        <div class="my-1 space-y-1">
          <template v-if="loading && !hasAnyTournaments">
            <div class="h-4 w-full animate-pulse rounded bg-elevated/70"></div>
          </template>
          <template v-else>
            <div
              v-for="item in visibleItems(cell.dateKey)"
              :key="item.documentId || item.id"
              class="truncate rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight tabular-nums sm:text-[11px]"
              :class="tierChipClass(item.tier)"
              :title="formatChipLabel(item)"
            >
              {{ formatChipLabel(item) }}
            </div>

            <div
              v-if="extraCount(cell.dateKey) > 0"
              class="px-0.5 text-[10px] font-semibold tabular-nums text-muted"
            >
              +{{ extraCount(cell.dateKey) }} giải khác
            </div>
          </template>
        </div>

        <!-- Bottom-right: Admin-only quick-add button -->
        <div v-if="isAdmin" class="flex justify-end">
          <button
            type="button"
            class="inline-flex h-5 w-5 items-center justify-center rounded border border-accent/40 bg-surface/90 text-accent shadow-sm transition-opacity duration-150 hover:bg-accent hover:text-white focus:opacity-100 dark:hover:text-zinc-950"
            :class="
              cell.dateKey === selectedDateKey
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100'
            "
            :aria-label="`Thêm giải vào ngày ${cell.dateKey}`"
            title="Lên lịch giải mới vào ngày này"
            @click.stop="emit('add-on-date', cell.dateKey)"
          >
            <Plus class="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CheckCircle2, Plus } from 'lucide-vue-next';
import type { Tournament } from '~/types';
import {
  buildCalendarGridDays,
  toVnTimeString,
  type CalendarDayCell,
} from '~/utils/calendar';
import { normalizeTier } from '~/utils/format';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

const props = defineProps<{
  year: number;
  month: number;
  selectedDateKey: string;
  todayKey: string;
  tournamentsByDate: Record<string, Tournament[]>;
  isAdmin: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{
  'select-date': [dateKey: string];
  'add-on-date': [dateKey: string];
}>();

const cells = computed(() =>
  buildCalendarGridDays(props.year, props.month, props.todayKey)
);

const hasAnyTournaments = computed(
  () => Object.keys(props.tournamentsByDate || {}).length > 0
);

function getSortedDayItems(dateKey: string): Tournament[] {
  const list = props.tournamentsByDate[dateKey];
  if (!list || list.length === 0) return [];
  if (list.length === 1) return list;
  return [...list].sort((a, b) => {
    const timeA = a.start_date ? Date.parse(a.start_date) : Number.MAX_SAFE_INTEGER;
    const timeB = b.start_date ? Date.parse(b.start_date) : Number.MAX_SAFE_INTEGER;
    if (timeA !== timeB) return timeA - timeB;
    return (a.name || '').localeCompare(b.name || '');
  });
}

function visibleItems(dateKey: string): Tournament[] {
  return getSortedDayItems(dateKey).slice(0, 2);
}

function extraCount(dateKey: string): number {
  const len = props.tournamentsByDate[dateKey]?.length ?? 0;
  return len > 2 ? len - 2 : 0;
}

function isCompletedOnlyDay(dateKey: string): boolean {
  const list = props.tournamentsByDate[dateKey];
  if (!list || list.length === 0) return false;
  return list.every((t) => t.status === 'completed');
}

function formatChipLabel(tournament: Tournament): string {
  const time = toVnTimeString(tournament.start_date);
  return time ? `${time} · ${tournament.name}` : tournament.name;
}

function tierChipClass(tier?: string | null): string {
  switch (normalizeTier(tier)) {
    case 'monthly':
      return 'border-purple-500/35 bg-purple-500/15 text-purple-700 dark:text-purple-300';
    case 'major':
      return 'border-yellow-500/40 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300';
    case 'fun':
      return 'border-orange-500/35 bg-orange-500/15 text-orange-700 dark:text-orange-300';
    case 'weekly':
    default:
      return 'border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300';
  }
}

function cellClasses(cell: CalendarDayCell): string {
  const isSelected = cell.dateKey === props.selectedDateKey;
  if (isSelected) {
    return cell.isCurrentMonth
      ? 'border-accent bg-accent/10 ring-1 ring-accent/40'
      : 'border-accent bg-accent/10 ring-1 ring-accent/40 opacity-75';
  }
  if (!cell.isCurrentMonth) {
    return 'border-line/70 bg-base/45 opacity-40 hover:opacity-70 hover:border-line-strong';
  }
  return 'border-line bg-base/40 hover:border-line-strong hover:bg-elevated/45';
}
</script>
