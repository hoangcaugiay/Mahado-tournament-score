<template>
  <NuxtLink
    :to="to"
    class="mahado-card group flex min-w-0 flex-col justify-between gap-4 rounded-xl border-line-strong/80 p-3.5 shadow-sm transition-colors duration-100 hover:border-accent/60 hover:bg-elevated/35 sm:p-5"
  >
    <!-- Top: Meta row + Title -->
    <div class="min-w-0 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2 text-xs font-medium tabular-nums text-muted">
          <span
            class="rounded border border-accent/35 bg-accent/10 px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider text-accent"
          >
            {{ tierShortLabel(tournament.tier) }}
          </span>
          <FormatBadge :format="tournament.format" size="xs" />
          <span class="inline-flex items-center gap-1.5">
            <Calendar class="h-3.5 w-3.5 text-muted" />
            {{ tournament.start_date ? formatDate(tournament.start_date) : 'Chưa xác định' }}
          </span>
        </div>

        <div class="flex items-center gap-2">
          <span
            v-if="tournament.challonge_url"
            class="inline-flex items-center gap-1 text-[11px] font-medium text-muted"
          >
            <Link2 class="h-3 w-3 text-muted" />
            Challonge
          </span>
          <StatusBadge :status="tournament.status" />
        </div>
      </div>

      <h3 class="truncate text-base font-bold tracking-tight text-ink transition-colors group-hover:text-accent sm:text-lg">
        {{ tournament.name }}
      </h3>
    </div>

    <!-- Middle: Equal-sized 3-column stat bar (no awkward gaps or mixed sizes) -->
    <div class="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-lg border border-line bg-base/75 min-[380px]:grid-cols-3 min-[380px]:divide-x min-[380px]:divide-y-0">
      <div class="min-w-0 px-3 py-2 sm:py-2.5">
        <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
          <Users class="h-3 w-3 shrink-0 text-sky-400 sm:h-3.5 sm:w-3.5" />
          <span class="break-words">Người chơi</span>
        </div>
        <div class="mt-1 break-words text-xs font-bold tabular-nums text-ink sm:text-sm">
          {{ summary.playersCount }}
        </div>
      </div>

      <div class="min-w-0 px-3 py-2 sm:py-2.5">
        <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
          <Swords class="h-3 w-3 shrink-0 text-orange-400 sm:h-3.5 sm:w-3.5" />
          <span class="break-words">Vòng đấu</span>
        </div>
        <div class="mt-1 break-words text-xs font-bold tabular-nums text-ink sm:text-sm">
          {{ tournament.total_rounds > 0 ? `${tournament.total_rounds} rounds` : 'Tùy số người' }}
        </div>
      </div>

      <div class="min-w-0 px-3 py-2 sm:py-2.5">
        <template v-if="tournament.status === 'ongoing'">
          <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
            <Clock class="h-3 w-3 shrink-0 text-win sm:h-3.5 sm:w-3.5" />
            <span class="break-words">Tiến độ</span>
          </div>
          <div class="mt-1 break-words text-xs font-bold tabular-nums text-win sm:text-sm">
            Round {{ summary.maxRoundRecorded || 1 }}/{{ tournament.total_rounds || '?' }}
          </div>
        </template>
        <template v-else-if="tournament.status === 'completed' && summary.totalPointsAwarded > 0">
          <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
            <Award class="h-3 w-3 shrink-0 text-amber-400 sm:h-3.5 sm:w-3.5" />
            <span class="break-words">Tổng điểm</span>
          </div>
          <div class="mt-1 break-words text-xs font-bold tabular-nums text-ink sm:text-sm">
            {{ formatScoreFixed(summary.totalPointsAwarded) }}
          </div>
        </template>
        <template v-else-if="tournament.status === 'completed'">
          <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
            <CheckCircle2 class="h-3 w-3 shrink-0 text-win sm:h-3.5 sm:w-3.5" />
            <span class="break-words">Kết quả</span>
          </div>
          <div class="mt-1 break-words text-xs font-bold text-ink sm:text-sm">Hoàn thành</div>
        </template>
        <template v-else>
          <div class="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-[11px]">
            <Award class="h-3 w-3 shrink-0 text-sky-400 sm:h-3.5 sm:w-3.5" />
            <span class="break-words">Luật điểm</span>
          </div>
          <div class="mt-1 break-words text-xs font-bold tabular-nums text-ink sm:text-sm">
            W{{ formatPoints(tournament.scoring_rule?.win ?? 1) }} / D{{ formatPoints(tournament.scoring_rule?.draw ?? 0.5) }}
          </div>
        </template>
      </div>
    </div>

    <!-- Bottom: Champion / Live status + Action link -->
    <div class="flex items-center justify-between gap-3 border-t border-line pt-3">
      <div
        v-if="tournament.status === 'ongoing'"
        class="inline-flex items-center gap-2 text-xs font-semibold text-win"
      >
        <span class="h-2 w-2 animate-pulse rounded-full bg-win"></span>
        Giải đang thi đấu
      </div>

      <div
        v-else-if="tournament.status === 'completed' && summary.winnerName"
        class="flex min-w-0 items-center gap-2 text-xs"
      >
        <Trophy class="h-4 w-4 shrink-0 text-amber-500" />
        <span class="font-semibold uppercase tracking-wider text-muted">Vô địch:</span>
        <span class="truncate font-bold text-amber-600 dark:text-amber-400">{{ summary.winnerName }}</span>
      </div>

      <span v-else class="text-xs font-medium text-muted">
        {{ tournament.status === 'upcoming' ? 'Giải sắp diễn ra' : 'Chưa có kết quả' }}
      </span>

      <span class="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted transition-colors group-hover:text-accent">
        Chi tiết
        <ChevronRight class="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
      </span>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Link2,
  Swords,
  Trophy,
  Users,
} from 'lucide-vue-next';
import type { RouteLocationRaw } from 'vue-router';
import type { Tournament } from '~/types';
import {
  computeTournamentSummary,
  formatDate,
  formatPoints,
  formatScoreFixed,
  tierShortLabel,
} from '~/utils/format';

const props = defineProps<{
  tournament: Tournament;
  to: RouteLocationRaw;
}>();

const summary = computed(() => computeTournamentSummary(props.tournament));
</script>
