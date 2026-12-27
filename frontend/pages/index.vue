<template>
  <div class="flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-10">
    <SidebarNav
      :seasons="seasonsStore.seasons"
      :season-id="selectedSeasonId"
      :tournaments="seasonTournaments"
      @update:season-id="handleSeasonChange"
    />

    <div class="min-w-0 flex-1 space-y-6">
      <!-- Editorial header -->
      <header class="space-y-4">
        <div class="space-y-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <span class="font-display text-xs font-bold uppercase tracking-[0.16em] text-accent">
              01 · Xếp hạng mùa giải
            </span>
            <StatusBadge v-if="season" :status="season.status" />
          </div>
          <h1 class="mahado-display-title">Bảng xếp hạng</h1>
          <p class="max-w-2xl text-sm leading-relaxed text-muted">
            {{
              season?.description ||
              'Tổng hợp điểm số, tỉ lệ thắng và thành tích từng giải đấu của toàn bộ người chơi trong mùa giải.'
            }}
          </p>
        </div>

        <!-- Open inline summary strip (no boxy KPI grid) -->
        <dl
          class="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y border-line py-3.5 text-sm"
        >
          <div v-if="season" class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Khai mạc</dt>
            <dd class="font-semibold tabular-nums text-ink">
              {{ formatDate(season.start_date) }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Người chơi</dt>
            <dd class="font-display text-lg font-bold leading-none tabular-nums text-ink">
              {{ leaderboardData?.stats?.total_players ?? 0 }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Giải đã đấu</dt>
            <dd class="flex items-baseline gap-1.5">
              <span class="font-display text-lg font-bold leading-none tabular-nums text-ink">
                {{ leaderboardData?.stats?.total_tournaments ?? 0 }}
              </span>
              <span class="text-xs text-muted tabular-nums">
                ({{ leaderboardData?.stats?.completed_tournaments ?? 0 }} xong)
              </span>
            </dd>
          </div>
          <div v-if="topPlayer" class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Dẫn đầu</dt>
            <dd class="flex items-baseline gap-1.5">
              <NuxtLink
                :to="`/players/${topPlayer.player.documentId}`"
                class="font-semibold text-ink transition-colors hover:text-accent"
              >
                {{ topPlayer.player.name }}
              </NuxtLink>
              <span class="font-display text-lg font-bold leading-none tabular-nums text-gold">
                {{ formatPoints(topPlayer.total_points) }} đ
              </span>
            </dd>
          </div>
        </dl>
      </header>

      <!-- Error -->
      <div
        v-if="errorMsg"
        class="flex items-center justify-between gap-3 rounded-lg border border-loss/30 bg-loss/10 px-4 py-3 text-sm text-loss"
      >
        <span>{{ errorMsg }}</span>
        <button type="button" class="shrink-0 text-xs font-semibold underline" @click="loadData">
          Thử lại
        </button>
      </div>

      <!-- Leaderboard -->
      <LeaderboardTable :entries="leaderboardData?.leaderboard || []" :loading="loading" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useSeasonsStore } from '~/stores/seasons';
import type { LeaderboardResponse, Tournament } from '~/types';
import { extractApiError } from '~/composables/useApi';
import { formatDate, formatPoints } from '~/utils/format';

const api = useApi();
const seasonsStore = useSeasonsStore();

const selectedSeasonId = ref('');
const leaderboardData = ref<LeaderboardResponse | null>(null);
const seasonTournaments = ref<Tournament[]>([]);
const loading = ref(true);
const errorMsg = ref('');

const season = computed(() => leaderboardData.value?.season || null);
const topPlayer = computed(() => leaderboardData.value?.leaderboard?.[0] || null);

async function loadData() {
  loading.value = true;
  errorMsg.value = '';
  try {
    const targetSeason = selectedSeasonId.value || undefined;
    const [lb, tRes] = await Promise.all([
      api.getLeaderboard(targetSeason),
      api.getTournaments({ seasonId: targetSeason }),
    ]);
    leaderboardData.value = lb;
    seasonTournaments.value = tRes.data || [];

    if (!selectedSeasonId.value && lb.season?.documentId) {
      selectedSeasonId.value = lb.season.documentId;
      seasonsStore.setSelectedSeason(selectedSeasonId.value);
    }
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    loading.value = false;
  }
}

async function handleSeasonChange(seasonId: string) {
  selectedSeasonId.value = seasonId;
  seasonsStore.setSelectedSeason(seasonId);
  await loadData();
}

onMounted(async () => {
  try {
    await seasonsStore.fetchSeasons(true);
    selectedSeasonId.value = seasonsStore.selectedSeasonId;
  } catch (err) {
    errorMsg.value = extractApiError(err);
  }
  await loadData();
});
</script>
