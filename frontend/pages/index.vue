<template>
  <div class="space-y-6">
    <!-- Editorial header -->
    <header class="space-y-1.5">
      <h1 class="mahado-display-title">Bảng xếp hạng</h1>
      <p class="min-h-[1rem] text-xs font-medium uppercase tracking-wider text-muted">
        <template v-if="season">
          {{ season.name }} ·
          {{ season.start_date ? `Bắt đầu ${formatDate(season.start_date)}` : 'Chưa bắt đầu' }}
        </template>
        <span v-else-if="loading" class="inline-block h-3 w-44 animate-pulse rounded bg-elevated align-middle"></span>
      </p>
      <p class="min-h-[1rem] text-xs text-muted">
        <span v-if="loading" class="inline-block h-3.5 w-64 animate-pulse rounded bg-elevated align-middle"></span>
        <template v-else>
          <span>{{ seasonStatusSummary }}</span>
          <span> · {{ leaderboardData?.stats?.total_players ?? 0 }} người chơi tham gia</span>
          <span> · {{ leaderboardData?.stats?.total_tournaments ?? 0 }} giải đấu đã đấu</span>
          <template v-if="topPlayer">
            <span> · Dẫn đầu: </span>
            <NuxtLink
              :to="`/players/${topPlayer.player.documentId}`"
              class="font-medium text-ink-soft transition-colors hover:text-accent"
            >
              {{ topPlayer.player.name }}
            </NuxtLink>
            <span class="tabular-nums">
              ({{ formatScoreFixed(topPlayer.total_points) }} điểm, {{ topPlayer.wins }}–{{ topPlayer.draws }}–{{ topPlayer.losses }})
            </span>
          </template>
        </template>
      </p>
    </header>

    <!-- API Error full-screen state when no data is cached -->
    <ApiErrorState
      v-if="errorMsg && !leaderboardData"
      :message="errorMsg"
      :retrying="fetching"
      @retry="loadData(true)"
    />

    <template v-else>
      <!-- Non-blocking warning if background refresh fails while showing cached data -->
      <div
        v-if="errorMsg"
        class="flex items-center justify-between gap-3 rounded-lg border border-loss/30 bg-loss/10 px-4 py-3 text-sm text-loss"
      >
        <span>{{ errorMsg }}</span>
        <button type="button" class="shrink-0 text-xs font-semibold underline" @click="loadData(true)">
          Thử lại
        </button>
      </div>

      <LeaderboardTable :entries="leaderboardData?.leaderboard || []" :loading="loading" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { useSeasonsStore } from '~/stores/seasons';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import { formatDate, formatScoreFixed } from '~/utils/format';

const seasonsStore = useSeasonsStore();
const dataStore = useTournamentDataStore();

const errorMsg = ref('');
const fetching = ref(false);

const activeSeasonId = computed(() => seasonsStore.selectedSeasonId || undefined);

const leaderboardData = computed(() =>
  dataStore.getCachedLeaderboard(activeSeasonId.value)
);

const loading = computed(() => fetching.value && !leaderboardData.value);

const season = computed(
  () =>
    leaderboardData.value?.season ||
    seasonsStore.seasons.find((s) => s.documentId === activeSeasonId.value) ||
    null
);
const topPlayer = computed(() => leaderboardData.value?.leaderboard?.[0] || null);

const seasonStatusSummary = computed(() => {
  const st = season.value?.status;
  if (st === 'active') return 'Mùa giải đang diễn ra';
  if (st === 'upcoming') return 'Mùa giải sắp diễn ra';
  if (st === 'ended') return 'Mùa giải đã kết thúc';
  return 'Đang cập nhật mùa giải';
});

async function loadData(force = false) {
  errorMsg.value = '';
  const hasCache = Boolean(dataStore.getCachedLeaderboard(activeSeasonId.value));
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    const res = await dataStore.ensureLeaderboard(activeSeasonId.value, { force });
    if (!seasonsStore.selectedSeasonId && res.season?.documentId) {
      seasonsStore.setSelectedSeason(res.season.documentId);
    }
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    fetching.value = false;
  }
}

watch(
  () => seasonsStore.selectedSeasonId,
  (nextId, prevId) => {
    dataStore.activeRouteContext = { kind: 'leaderboard', seasonId: nextId || undefined };
    if (nextId !== prevId) {
      loadData(false);
    }
  }
);

onMounted(async () => {
  dataStore.activeRouteContext = {
    kind: 'leaderboard',
    seasonId: activeSeasonId.value,
  };
  try {
    await seasonsStore.fetchSeasons();
  } catch {
    // Non-blocking; ensureLeaderboard will report connection error if needed
  }
  await loadData(false);
  dataStore.checkForUpdates();
});
</script>
