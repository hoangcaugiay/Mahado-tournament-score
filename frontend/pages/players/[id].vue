<template>
  <div class="space-y-8">
    <NuxtLink
      to="/"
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
      back-to="/"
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
          <div class="min-w-0 pt-1">
            <h1 class="mahado-display-title">{{ history.player.name }}</h1>
            <p class="mt-1.5 text-sm text-muted">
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

        <!-- Open inline summary strip -->
        <dl class="flex flex-wrap items-baseline gap-x-8 gap-y-3 border-y border-line py-3.5 text-sm">
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Tổng điểm</dt>
            <dd class="font-display text-2xl font-bold leading-none tabular-nums text-gold">
              {{ formatPoints(history.summary.total_points) }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Số giải</dt>
            <dd class="font-display text-xl font-bold leading-none tabular-nums text-ink">
              {{ history.summary.tournaments_played }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">W–D–L</dt>
            <dd class="font-display text-xl font-bold leading-none tabular-nums">
              <span class="text-win">{{ history.summary.wins }}</span>
              <span class="mx-1 text-muted/60">–</span>
              <span class="text-draw">{{ history.summary.draws }}</span>
              <span class="mx-1 text-muted/60">–</span>
              <span class="text-loss">{{ history.summary.losses }}</span>
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Tỉ lệ thắng</dt>
            <dd class="font-display text-xl font-bold leading-none tabular-nums text-accent">
              {{ history.summary.win_rate }}%
            </dd>
          </div>
        </dl>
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
            class="flex items-center justify-between gap-4 px-4 py-3.5"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="truncate font-semibold text-ink">{{ s.name }}</span>
                <StatusBadge :status="s.status" />
              </div>
              <div class="mt-0.5 text-xs tabular-nums text-muted">
                {{ s.tournaments_played }} giải · {{ s.wins }}–{{ s.draws }}–{{ s.losses }}
              </div>
            </div>
            <div class="text-right">
              <div class="font-display text-2xl font-bold leading-none tabular-nums text-gold">
                {{ formatPoints(s.points) }}
              </div>
              <div class="mt-0.5 text-[11px] uppercase tracking-wider text-muted">điểm</div>
            </div>
          </div>
        </div>
      </section>

      <!-- Match history -->
      <section class="space-y-3">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          Lịch sử thi đấu &amp; từng round
        </h2>

        <div v-if="history.tournaments.length === 0" class="mahado-card px-4 py-14 text-center text-sm text-muted">
          Chưa có lịch sử thi đấu.
        </div>

        <div v-for="t in history.tournaments" v-else :key="t.documentId" class="mahado-card overflow-hidden">
          <div class="flex flex-col gap-2 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <NuxtLink
                  :to="`/tournaments/${t.documentId}`"
                  class="truncate font-semibold text-ink transition-colors hover:text-accent"
                >
                  {{ t.name }}
                </NuxtLink>
                <StatusBadge :status="t.status" />
              </div>
              <div class="mt-0.5 text-xs tabular-nums text-muted">
                {{ t.season?.name || 'Không rõ mùa' }} · {{ formatDateTime(t.start_date) }}
              </div>
            </div>
            <div class="flex items-center gap-4 text-sm tabular-nums">
              <span class="text-xs font-medium text-muted">
                <span class="text-win">{{ t.wins }}</span>–<span class="text-draw">{{ t.draws }}</span>–<span class="text-loss">{{ t.losses }}</span>
              </span>
              <span class="font-display text-xl font-bold text-ink">{{ formatPoints(t.points) }} đ</span>
            </div>
          </div>

          <table class="w-full text-sm">
            <tbody class="divide-y divide-line">
              <tr v-for="r in t.rounds" :key="r.documentId" class="transition-colors hover:bg-elevated/40">
                <td class="w-24 py-2.5 pl-4 text-xs font-semibold uppercase tracking-wider text-muted tabular-nums">
                  Round {{ r.round_number }}
                </td>
                <td class="w-24 py-2.5">
                  <span class="text-xs font-bold uppercase" :class="resultClass(r.result)">
                    {{ resultText(r.result) }}
                  </span>
                </td>
                <td class="py-2.5 text-ink-soft">
                  <span v-if="r.result === 'bye'" class="italic text-muted">Miễn đấu (BYE)</span>
                  <template v-else>
                    <span class="text-muted">vs</span> {{ r.opponent_name || '—' }}
                  </template>
                </td>
                <td class="hidden py-2.5 text-xs text-muted md:table-cell">{{ r.note }}</td>
                <td class="py-2.5 pr-4 text-right font-semibold tabular-nums text-ink">
                  {{ Number(r.points || 0) > 0 ? `+${formatPoints(r.points)}` : formatPoints(r.points) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import type { MatchResult } from '~/types';
import { formatDateTime, formatPoints, getInitials } from '~/utils/format';

const route = useRoute();
const api = useApi();
const dataStore = useTournamentDataStore();

const playerId = computed(() => String(route.params.id));
const history = computed(() => dataStore.getCachedPlayerHistory(playerId.value));
const fetching = ref(false);
const loading = computed(() => fetching.value && !history.value);
const errorMsg = ref('');

const avatarUrl = computed(() => api.getMediaUrl(history.value?.player?.avatar_url || null));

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
  const hasCache = Boolean(dataStore.getCachedPlayerHistory(playerId.value));
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    await dataStore.ensurePlayerHistory(playerId.value, { force });
  } catch (err) {
    if (!hasCache) {
      errorMsg.value = extractApiError(err);
    }
  } finally {
    fetching.value = false;
  }
}

watch(playerId, (id) => {
  dataStore.activeRouteContext = { kind: 'player', id };
  loadPlayer(false);
});

onMounted(async () => {
  dataStore.activeRouteContext = { kind: 'player', id: playerId.value };
  await loadPlayer(false);
  dataStore.checkForUpdates();
});
</script>
