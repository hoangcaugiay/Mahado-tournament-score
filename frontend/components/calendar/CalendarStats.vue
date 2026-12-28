<template>
  <section class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Thống kê lịch giải đấu">
    <!-- Card 1: Giải trong tháng -->
    <div class="rounded-xl border border-line bg-surface p-4">
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider text-muted">
          GIẢI TRONG THÁNG
        </span>
        <Calendar class="h-4 w-4 shrink-0 text-accent" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-2 h-8 w-14 animate-pulse rounded bg-elevated"
      ></div>
      <div v-else class="mt-2 text-2xl font-bold leading-none tabular-nums text-ink sm:text-3xl">
        {{ stats.monthTotal }}
      </div>
      <div class="mt-2 text-xs tabular-nums text-muted">
        Tháng {{ paddedMonth }} / {{ year }}
      </div>
    </div>

    <!-- Card 2: Sắp diễn ra -->
    <div class="rounded-xl border border-line bg-surface p-4">
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider text-muted">
          SẮP DIỄN RA
        </span>
        <CalendarClock class="h-4 w-4 shrink-0 text-accent" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-2 h-8 w-14 animate-pulse rounded bg-elevated"
      ></div>
      <div v-else class="mt-2 text-2xl font-bold leading-none tabular-nums text-ink sm:text-3xl">
        {{ stats.upcomingCount }}
      </div>
      <div class="mt-2 truncate text-xs tabular-nums text-muted">
        <template v-if="stats.nearestUpcoming">
          Gần nhất: {{ formatVnDayMonth(stats.nearestUpcoming.dateKey) }}
          <template v-if="stats.nearestUpcoming.time"> · {{ stats.nearestUpcoming.time }}</template>
        </template>
        <template v-else>Chưa có lịch</template>
      </div>
    </div>

    <!-- Card 3: Đang diễn ra -->
    <div class="rounded-xl border border-line bg-surface p-4">
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider text-muted">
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
        class="mt-2 h-8 w-14 animate-pulse rounded bg-elevated"
      ></div>
      <div v-else class="mt-2 text-2xl font-bold leading-none tabular-nums text-ink sm:text-3xl">
        {{ stats.ongoingCount }}
      </div>
      <div class="mt-2 truncate text-xs text-muted">
        <template v-if="stats.firstOngoingName">
          <span class="font-medium text-win">Live</span> · {{ stats.firstOngoingName }}
        </template>
        <template v-else>Không có giải live</template>
      </div>
    </div>

    <!-- Card 4: Tổng người chơi -->
    <div class="rounded-xl border border-line bg-surface p-4">
      <div class="flex items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider text-muted">
          TỔNG NGƯỜI CHƠI
        </span>
        <Users class="h-4 w-4 shrink-0 text-muted" />
      </div>
      <div
        v-if="loading && !tournaments.length"
        class="mt-2 h-8 w-16 animate-pulse rounded bg-elevated"
      ></div>
      <div v-else class="mt-2 text-2xl font-bold leading-none tabular-nums text-ink sm:text-3xl">
        {{ displayPlayersCount }}
      </div>
      <div class="mt-2 truncate text-xs tabular-nums text-muted">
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
