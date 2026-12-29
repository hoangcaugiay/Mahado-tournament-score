<template>
  <section class="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" aria-label="Thống kê lịch giải đấu">
    <!-- Card 1: Giải trong tháng -->
    <div class="min-w-0 rounded-xl border border-line bg-surface p-2.5 sm:p-4">
      <div class="flex min-w-0 items-center justify-between gap-1.5 sm:gap-2">
        <span class="min-w-0 truncate font-display text-[10px] font-bold uppercase leading-tight tracking-wide text-muted sm:text-xs sm:tracking-wider">
          GIẢI TRONG THÁNG
        </span>
        <Calendar class="h-4 w-4 shrink-0 text-accent" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-1.5 h-8 w-14 animate-pulse rounded bg-elevated sm:mt-2"
      ></div>
      <div v-else class="mt-1.5 text-2xl font-bold leading-none tabular-nums text-ink sm:mt-2 sm:text-3xl">
        {{ stats.monthTotal }}
      </div>
      <div class="mt-1.5 truncate text-[11px] tabular-nums text-muted sm:mt-2 sm:text-xs">
        Tháng {{ paddedMonth }} / {{ year }}
      </div>
    </div>

    <!-- Card 2: Sắp diễn ra -->
    <div class="min-w-0 rounded-xl border border-line bg-surface p-2.5 sm:p-4">
      <div class="flex min-w-0 items-center justify-between gap-1.5 sm:gap-2">
        <span class="min-w-0 truncate font-display text-[10px] font-bold uppercase leading-tight tracking-wide text-muted sm:text-xs sm:tracking-wider">
          SẮP DIỄN RA
        </span>
        <CalendarClock class="h-4 w-4 shrink-0 text-accent" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-1.5 h-8 w-14 animate-pulse rounded bg-elevated sm:mt-2"
      ></div>
      <div v-else class="mt-1.5 text-2xl font-bold leading-none tabular-nums text-ink sm:mt-2 sm:text-3xl">
        {{ stats.upcomingCount }}
      </div>
      <div class="mt-1.5 truncate text-[11px] tabular-nums text-muted sm:mt-2 sm:text-xs">
        <template v-if="stats.nearestUpcoming">
          Gần nhất: {{ formatVnDayMonth(stats.nearestUpcoming.dateKey) }}
          <template v-if="stats.nearestUpcoming.time"> · {{ stats.nearestUpcoming.time }}</template>
        </template>
        <template v-else>Chưa có lịch</template>
      </div>
    </div>

    <!-- Card 3: Đang diễn ra -->
    <div class="min-w-0 rounded-xl border border-line bg-surface p-2.5 sm:p-4">
      <div class="flex min-w-0 items-center justify-between gap-1.5 sm:gap-2">
        <span class="min-w-0 truncate font-display text-[10px] font-bold uppercase leading-tight tracking-wide text-muted sm:text-xs sm:tracking-wider">
          ĐANG DIỄN RA
        </span>
        <span
          class="inline-flex h-2.5 w-2.5 shrink-0 rounded-full"
          :class="stats.ongoingCount > 0 ? 'animate-pulse bg-win' : 'bg-muted/40'"
          aria-hidden="true"
        ></span>
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-1.5 h-8 w-14 animate-pulse rounded bg-elevated sm:mt-2"
      ></div>
      <div v-else class="mt-1.5 text-2xl font-bold leading-none tabular-nums text-ink sm:mt-2 sm:text-3xl">
        {{ stats.ongoingCount }}
      </div>
      <div class="mt-1.5 truncate text-[11px] text-muted sm:mt-2 sm:text-xs">
        <template v-if="stats.firstOngoingName">
          <span class="font-medium text-win">Live</span> · {{ stats.firstOngoingName }}
        </template>
        <template v-else>Không có giải live</template>
      </div>
    </div>

    <!-- Card 4: Tổng người chơi -->
    <div class="min-w-0 rounded-xl border border-line bg-surface p-2.5 sm:p-4">
      <div class="flex min-w-0 items-center justify-between gap-1.5 sm:gap-2">
        <span class="min-w-0 truncate font-display text-[10px] font-bold uppercase leading-tight tracking-wide text-muted sm:text-xs sm:tracking-wider">
          TỔNG NGƯỜI CHƠI
        </span>
        <Users class="h-4 w-4 shrink-0 text-muted" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-1.5 h-8 w-16 animate-pulse rounded bg-elevated sm:mt-2"
      ></div>
      <div v-else class="mt-1.5 text-2xl font-bold leading-none tabular-nums text-ink sm:mt-2 sm:text-3xl">
        {{ displayPlayersCount }}
      </div>
      <div class="mt-1.5 truncate text-[11px] tabular-nums text-muted sm:mt-2 sm:text-xs">
        <template v-if="stats.monthPlayersCount > 0">
          {{ stats.tournamentsWithPlayersCount }}/{{ stats.monthTotal }} giải có DS<template
            v-if="stats.seasonPlayersCount > 0"
          >
            · Mùa: {{ stats.seasonPlayersCount }}
          </template>
        </template>
        <template v-else>
          Tính thực tế vào ngày đấu<template v-if="stats.seasonPlayersCount > 0">
            · Mùa: {{ stats.seasonPlayersCount }}
          </template>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Calendar, CalendarClock, Users } from 'lucide-vue-next';
import type { Tournament } from '~/types';
import { computeMonthCalendarStats, formatVnDayMonth } from '~/utils/calendar';

const props = defineProps<{
  tournaments: Tournament[];
  month: number;
  year: number;
  seasonPlayersCount?: number;
  loading?: boolean;
}>();

const paddedMonth = computed(() => String(props.month).padStart(2, '0'));

const stats = computed(() =>
  computeMonthCalendarStats(
    props.tournaments,
    props.year,
    props.month,
    new Date(),
    props.seasonPlayersCount
  )
);

const displayPlayersCount = computed(() =>
  stats.value.monthPlayersCount > 0
    ? stats.value.monthPlayersCount
    : stats.value.seasonPlayersCount || 0
);
</script>
