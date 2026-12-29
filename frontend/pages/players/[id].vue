<template>
  <div class="space-y-8">
    <NuxtLink
      to="/leaderboard"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
    >
      <ArrowLeft class="h-4 w-4" />
      Quay lại bảng xếp hạng
    </NuxtLink>

    <div v-if="loading" class="flex items-center gap-4">
      <div class="h-16 w-16 animate-pulse rounded-full bg-elevated"></div>
      <div class="space-y-2">
        <div class="h-7 w-48 animate-pulse rounded bg-elevated"></div>
        <div class="h-4 w-32 animate-pulse rounded bg-elevated"></div>
      </div>
    </div>

    <ApiErrorState
      v-else-if="errorMsg || !history"
      :message="errorMsg || 'Không tìm thấy người chơi.'"
      :retrying="fetching"
      back-to="/leaderboard"
      back-label="Về bảng xếp hạng"
      @retry="loadPlayer(true)"
    />

    <template v-else>
      <header class="space-y-5">
        <div class="flex items-start gap-4 sm:gap-5">
          <img
            v-if="avatarUrl"
            :src="avatarUrl"
            :alt="history.player.name"
            class="h-16 w-16 shrink-0 rounded-full border border-line object-cover sm:h-20 sm:w-20"
          />
          <span
            v-else
            class="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-line bg-elevated font-display text-2xl font-bold text-ink-soft sm:h-20 sm:w-20"
          >
            {{ getInitials(history.player.name) }}
          </span>
          <div class="min-w-0 flex-1 pt-1">
            <h1 class="mahado-display-title break-words">{{ history.player.name }}</h1>
            <p class="mt-1.5 break-words text-sm text-muted">
              <span v-if="history.player.nickname" class="font-medium text-ink-soft">
                {{ history.player.nickname }}
              </span>
              <span v-if="history.player.nickname && history.player.challonge_username"> · </span>
              <span v-if="history.player.challonge_username" class="text-accent">
                @{{ history.player.challonge_username }}
              </span>
            </p>
            <p v-if="history.player.bio" class="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
              {{ history.player.bio }}
            </p>
          </div>
        </div>

        <!-- 3 Format Summary Cards: Tổng (2 Format) / Dandy (EDISON) / Morall (HAT) -->
        <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div
            v-for="card in formatSummaryCards"
            :key="card.key"
            class="mahado-card flex flex-col justify-between gap-2.5 p-4 transition-colors"
            :class="card.cardClass"
          >
            <div class="flex items-center justify-between gap-2">
              <div v-if="card.key === 'total'" class="flex items-center gap-2">
                <div class="flex items-center -space-x-1">
                  <FormatIcon
                    v-for="fmt in formatsStore.activeFormats.slice(0, 3)"
                    :key="fmt.slug"
                    :format="fmt.slug"
                    size="sm"
                  />
                </div>
                <span class="font-display text-xs font-bold uppercase tracking-wider" :class="card.titleClass">
                  {{ card.title }}
                </span>
              </div>
              <div v-else class="flex items-center gap-2" :title="card.title" :aria-label="card.title">
                <FormatIcon :format="card.key" size="md" />
              </div>
              <span class="text-xs font-medium tabular-nums text-muted">
                {{ card.stats.tournaments_count }} giải
              </span>
            </div>

            <div class="flex items-baseline justify-between gap-3">
              <div class="font-display text-2xl font-bold leading-none tabular-nums" :class="card.pointsClass">
                {{ formatScoreFixed(card.stats.points) }}
                <span class="ml-0.5 text-xs font-normal text-muted">điểm</span>
              </div>
              <div class="text-xs font-semibold tabular-nums">
                <span class="text-win">{{ card.stats.wins }}</span>
                <span class="mx-0.5 text-muted/60">–</span>
                <span class="text-draw">{{ card.stats.draws }}</span>
                <span class="mx-0.5 text-muted/60">–</span>
                <span class="text-loss">{{ card.stats.losses }}</span>
              </div>
            </div>

            <div class="flex items-center justify-between border-t border-line/70 pt-2 text-[11px] tabular-nums text-muted">
              <span>Tỉ lệ thắng</span>
              <span class="font-semibold text-ink-soft">{{ card.stats.win_rate.toFixed(2) }}%</span>
            </div>
          </div>
        </div>
      </header>

      <!-- Per-season summary -->
      <section v-if="history.seasons.length > 0" class="space-y-3">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          Thành tích theo mùa giải
        </h2>
        <div class="mahado-card divide-y divide-line">
          <div
            v-for="s in history.seasons"
            :key="s.documentId"
            class="flex items-center justify-between gap-3 px-3.5 py-3 sm:gap-4 sm:px-4 sm:py-3.5"
          >
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="truncate font-semibold text-ink">{{ s.name }}</span>
                <StatusBadge :status="s.status" />
              </div>
              <div class="mt-0.5 text-xs tabular-nums text-muted">
                {{ s.tournaments_played }} giải · {{ s.wins }}–{{ s.draws }}–{{ s.losses }}
              </div>
            </div>
            <div class="shrink-0 text-right">
              <div class="font-display text-xl font-bold leading-none tabular-nums text-gold sm:text-2xl">
                {{ formatPoints(s.points) }}
              </div>
              <div class="mt-0.5 text-[11px] uppercase tracking-wider text-muted">điểm</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Match history -->
      <section class="space-y-3">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
            Lịch sử thi đấu &amp; từng round
          </h2>

          <div
            class="inline-flex max-w-full flex-wrap items-center gap-1 self-start rounded-lg border border-line bg-surface p-1"
            role="tablist"
            aria-label="Lọc lịch sử theo format"
          >
            <button
              v-for="tab in historyFormatTabs"
              :key="tab.value"
              type="button"
              role="tab"
              :aria-selected="selectedFormat === tab.value"
              :aria-label="tab.value === 'all' ? tab.compactLabel : `Format ${tab.compactLabel}`"
              :title="tab.value === 'all' ? tab.compactLabel : `Format ${tab.compactLabel}`"
              class="inline-flex h-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors duration-100"
              :class="[tab.value === 'all' ? 'px-3' : 'px-2.5', historyTabClass(tab.value)]"
              @click="selectFormat(tab.value)"
            >
              <span v-if="tab.value === 'all'">{{ tab.compactLabel }}</span>
              <FormatIcon v-else :format="tab.value" size="sm" />
            </button>
          </div>
        </div>

        <div v-if="history.tournaments.length === 0" class="mahado-card px-4 py-14 text-center text-sm text-muted">
          Chưa có lịch sử thi đấu.
        </div>

        <div v-for="t in history.tournaments" v-else :key="t.documentId" class="mahado-card overflow-hidden">
          <div class="flex flex-col gap-2 border-b border-line px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3.5">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <NuxtLink
                  :to="`/tournaments/${t.documentId}`"
                  class="truncate font-semibold text-ink transition-colors hover:text-accent"
                >
                  {{ t.name }}
                </NuxtLink>
                <FormatBadge :format="t.format" size="xs" />
                <StatusBadge :status="t.status" />
              </div>
              <div class="mt-0.5 text-xs tabular-nums text-muted">
                {{ t.season?.name || 'Không rõ mùa' }} · {{ formatDateTime(t.start_date) }}
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-4 text-sm tabular-nums">
              <span class="text-xs font-medium text-muted">
                <span class="text-win">{{ t.wins }}</span>–<span class="text-draw">{{ t.draws }}</span>–<span class="text-loss">{{ t.losses }}</span>
              </span>
              <span class="font-display text-xl font-bold text-ink">{{ formatPoints(t.points) }} đ</span>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <tbody class="divide-y divide-line">
                <tr v-for="r in t.rounds" :key="r.documentId" class="transition-colors hover:bg-elevated/40">
                  <td class="w-12 whitespace-nowrap py-2.5 pl-3 pr-1.5 text-xs font-semibold uppercase tracking-wider text-muted tabular-nums sm:w-24 sm:pl-4 sm:pr-2">
                    <span class="sm:hidden">R{{ r.round_number }}</span>
                    <span class="hidden sm:inline">Round {{ r.round_number }}</span>
                  </td>
                  <td class="w-14 whitespace-nowrap py-2.5 pr-1.5 sm:w-24 sm:pr-2">
                    <span class="text-xs font-bold uppercase" :class="resultClass(r.result)">
                      {{ resultText(r.result) }}
                    </span>
                  </td>
                  <td class="min-w-0 py-2.5 pr-2 text-ink-soft [overflow-wrap:anywhere]">
                    <span v-if="r.result === 'bye'" class="italic text-muted">Miễn đấu (BYE)</span>
                    <template v-else>
                      <span class="text-muted">vs</span> {{ r.opponent_name || '—' }}
                    </template>
                    <div v-if="r.note" class="mt-0.5 text-[11px] text-muted md:hidden">
                      {{ r.note }}
                    </div>
                  </td>
                  <td class="hidden py-2.5 text-xs text-muted md:table-cell">{{ r.note }}</td>
                  <td class="whitespace-nowrap py-2.5 pr-3 text-right font-semibold tabular-nums text-ink sm:pr-4">
                    {{ Number(r.points || 0) > 0 ? `+${formatPoints(r.points)}` : formatPoints(r.points) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { useFormatsStore } from '~/stores/formats';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import type { FormatBreakdownStats, MatchResult, TournamentFormatFilter } from '~/types';
import {
  formatDateTime,
  formatPoints,
  formatScoreFixed,
  getInitials,
} from '~/utils/format';

const route = useRoute();
const api = useApi();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();

const historyFormatTabs = computed(() => [
  { value: 'all', compactLabel: 'Tất cả' },
  ...formatsStore.activeFormats.map((f) => ({ value: f.slug, compactLabel: f.name })),
]);

const playerId = computed(() => String(route.params.id));
const selectedFormat = ref<TournamentFormatFilter>('all');
const history = computed(() =>
  dataStore.getCachedPlayerHistory(playerId.value, undefined, selectedFormat.value)
);
const fetching = ref(false);
const loading = computed(() => fetching.value && !history.value);
const errorMsg = ref('');

const avatarUrl = computed(() => api.getMediaUrl(history.value?.player?.avatar_url || null));

function emptyBreakdown(): FormatBreakdownStats {
  return {
    points: 0,
    base_points: 0,
    bonus_points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    byes: 0,
    win_rate: 0,
    tournaments_count: 0,
  };
}

const formatSummaryCards = computed(() => {
  const h = history.value;
  if (!h) return [];
  const totalFallback: FormatBreakdownStats = {
    points: h.summary.total_points,
    base_points: h.summary.total_points,
    bonus_points: 0,
    wins: h.summary.wins,
    draws: h.summary.draws,
    losses: h.summary.losses,
    byes: h.summary.byes,
    win_rate: h.summary.win_rate,
    tournaments_count: h.summary.tournaments_played,
  };
  const sbf = h.summaryByFormat;
  const cards = [
    {
      key: 'total',
      title: `Tổng (${formatsStore.activeFormats.length} Format)`,
      stats: sbf?.total || totalFallback,
      cardClass: 'border-gold/30',
      titleClass: 'text-gold',
      pointsClass: 'text-gold',
    },
  ];
  for (const fmt of formatsStore.activeFormats) {
    const palette = formatsStore.getFormatPalette(fmt.slug);
    cards.push({
      key: fmt.slug,
      title: fmt.name,
      stats: sbf?.[fmt.slug] || emptyBreakdown(),
      cardClass: palette.cardBorderClass,
      titleClass: palette.titleClass,
      pointsClass: 'text-ink',
    });
  }
  return cards;
});

function historyTabClass(value: TournamentFormatFilter) {
  if (selectedFormat.value !== value) {
    return 'border-transparent text-muted opacity-70 hover:border-line hover:bg-elevated/50 hover:text-ink hover:opacity-100';
  }
  if (value === 'all') {
    return 'border-accent/60 bg-accent/15 text-accent shadow-sm ring-1 ring-accent/25 opacity-100';
  }
  return formatsStore.getFormatPalette(value).activeTabClass;
}

function selectFormat(format: TournamentFormatFilter) {
  if (selectedFormat.value === format) return;
  selectedFormat.value = format;
  dataStore.activeRouteContext = { kind: 'player', id: playerId.value, format };
  loadPlayer(false);
}

function resultClass(result: MatchResult) {
  if (result === 'win') return 'text-win';
  if (result === 'draw') return 'text-draw';
  if (result === 'bye') return 'text-accent';
  return 'text-loss';
}

function resultText(result: MatchResult) {
  if (result === 'win') return 'Thắng';
  if (result === 'draw') return 'Hòa';
  if (result === 'bye') return 'Bye';
  return 'Thua';
}

async function loadPlayer(force = false) {
  errorMsg.value = '';
  const fmt = selectedFormat.value;
  const hasCache = Boolean(dataStore.getCachedPlayerHistory(playerId.value, undefined, fmt));
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    await dataStore.ensurePlayerHistory(playerId.value, { force, format: fmt });
  } catch (err) {
    if (!hasCache) {
      errorMsg.value = extractApiError(err);
    }
  } finally {
    fetching.value = false;
  }
}

watch(playerId, (id) => {
  dataStore.activeRouteContext = { kind: 'player', id, format: selectedFormat.value };
  loadPlayer(false);
});

onMounted(async () => {
  dataStore.activeRouteContext = {
    kind: 'player',
    id: playerId.value,
    format: selectedFormat.value,
  };
  await loadPlayer(false);
  dataStore.checkForUpdates();
});
</script>
