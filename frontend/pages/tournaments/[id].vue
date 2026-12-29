<template>
  <div class="space-y-6">
    <NuxtLink
      :to="backLink"
      class="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-ink"
    >
      <ArrowLeft class="h-3.5 w-3.5" />
      {{ backLabel }}
    </NuxtLink>

    <div v-if="loading" class="space-y-4">
      <div class="h-36 animate-pulse rounded-xl bg-elevated"></div>
      <div class="h-28 animate-pulse rounded-xl bg-elevated"></div>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div v-for="i in 6" :key="i" class="h-20 animate-pulse rounded-lg bg-elevated"></div>
      </div>
    </div>

    <ApiErrorState
      v-else-if="errorMsg || !tournament"
      :message="errorMsg || 'Không tìm thấy giải đấu.'"
      :retrying="fetching"
      :back-to="typeof backLink === 'string' ? backLink : '/tournaments'"
      :back-label="backLabel"
      @retry="loadData(true)"
    />

    <template v-else>
      <!-- Challonge-inspired Header Card -->
      <section class="mahado-card overflow-hidden">
        <div class="h-1 w-full bg-orange-500"></div>
        <div class="space-y-4 p-4 sm:space-y-5 sm:p-6">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 space-y-2">
              <div class="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <h1 class="mahado-display-title min-w-0 max-w-full [overflow-wrap:anywhere]">{{ tournament.name }}</h1>
                <span
                  class="rounded border border-accent/40 bg-accent/15 px-2.5 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-accent"
                >
                  {{ tierLabel(tournament.tier) }}
                </span>
                <FormatBadge :format="tournament.format" />
              </div>
              <div class="h-1 w-12 rounded-full bg-orange-500"></div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="auth.isAdmin && (tournament.challonge_url || tournament.challonge_slug)"
                type="button"
                class="mahado-action-btn mahado-action-accent px-3.5 py-2 text-xs font-semibold"
                :disabled="syncingChallonge"
                @click="handleSyncChallonge"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': syncingChallonge }" />
                {{ syncingChallonge ? 'Đang sync…' : 'Sync từ Challonge' }}
              </button>

              <button
                v-if="auth.isAdmin"
                type="button"
                class="mahado-action-btn mahado-action-neutral px-3 py-2 text-xs font-semibold"
                @click="toggleChallongeEditor"
              >
                <Link2 class="h-3.5 w-3.5" />
                {{ tournament.challonge_url || tournament.challonge_slug ? 'Đổi link' : 'Gắn link Challonge' }}
              </button>

              <a
                v-if="tournament.challonge_url"
                :href="tournament.challonge_url"
                target="_blank"
                rel="noopener noreferrer"
                class="mahado-action-btn mahado-action-neutral px-3.5 py-2 text-xs font-semibold"
              >
                Mở trên Challonge
                <ArrowUpRight class="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <!-- Admin inline Challonge link & sync bar -->
          <form
            v-if="auth.isAdmin && showChallongeEditor"
            class="flex flex-col gap-2 rounded-lg border border-accent/35 bg-accent/5 p-3 sm:flex-row sm:items-center"
            @submit.prevent="handleSaveAndSyncChallonge"
          >
            <div class="relative min-w-0 flex-1">
              <Link2 class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                v-model="challongeLinkInput"
                type="text"
                placeholder="Dán link Challonge (VD: https://challonge.com/mahado_weekly_12)"
                class="mahado-input pl-9 text-xs"
                :disabled="syncingChallonge"
              />
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                class="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:opacity-50 dark:text-zinc-950"
                :disabled="syncingChallonge"
              >
                <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': syncingChallonge }" />
                <span>{{ syncingChallonge ? 'Đang lưu & sync…' : 'Lưu & Sync ngay' }}</span>
              </button>
              <button
                type="button"
                class="mahado-action-btn mahado-action-neutral px-3 py-2 text-xs"
                :disabled="syncingChallonge"
                @click="showChallongeEditor = false"
              >
                Hủy
              </button>
            </div>
          </form>

          <div
            v-if="syncFeedback.message"
            class="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium"
            :class="
              syncFeedback.type === 'success'
                ? 'border-win/35 bg-win/10 text-win'
                : 'border-loss/35 bg-loss/10 text-loss'
            "
          >
            <span class="min-w-0 break-words">{{ syncFeedback.message }}</span>
            <button type="button" class="shrink-0 text-[11px] underline opacity-80 hover:opacity-100" @click="syncFeedback.message = ''">
              Đóng
            </button>
          </div>

          <!-- Metadata grid like Challonge summary panel -->
          <div class="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg border border-line bg-base/75 p-3 text-xs sm:grid-cols-2 sm:gap-x-6 sm:p-4 lg:grid-cols-5">
            <div class="min-w-0 space-y-1">
              <div class="font-semibold uppercase tracking-wider text-muted">Trạng thái</div>
              <div><StatusBadge :status="tournament.status" /></div>
            </div>
            <div class="min-w-0 space-y-1">
              <div class="font-semibold uppercase tracking-wider text-muted">Người chơi</div>
              <div class="flex items-center gap-1.5 text-sm font-semibold tabular-nums text-ink">
                <Users class="h-3.5 w-3.5 shrink-0 text-orange-400" />
                {{ standings.length }}
              </div>
            </div>
            <div class="min-w-0 space-y-1">
              <div class="font-semibold uppercase tracking-wider text-muted">Số Round</div>
              <div class="text-sm font-semibold tabular-nums text-ink">
                {{ maxRoundCount }} rounds
              </div>
            </div>
            <div class="min-w-0 space-y-1">
              <div class="font-semibold uppercase tracking-wider text-muted">Thời gian</div>
              <div class="break-words text-sm font-medium tabular-nums text-ink-soft">
                {{ tournament.start_date ? formatDateTime(tournament.start_date) : 'Chưa xác định' }}
              </div>
            </div>
            <div class="col-span-2 min-w-0 space-y-1 sm:col-span-2 lg:col-span-1">
              <div class="font-semibold uppercase tracking-wider text-muted">Mùa giải</div>
              <div class="truncate text-sm font-medium text-ink-soft">
                {{ tournament.season?.name || '—' }}
              </div>
            </div>
          </div>

          <!-- View mode tabs (Challonge sidebar style: Bracket / Standings) -->
          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div class="grid w-full grid-cols-1 gap-1.5 rounded-xl border border-line-strong bg-base p-1 min-[380px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:gap-2 sm:p-1.5">
              <button
                type="button"
                class="inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-all duration-150 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
                :class="
                  viewMode === 'matches'
                    ? 'border-accent bg-accent text-white shadow-sm'
                    : 'border-transparent text-muted hover:border-line-strong hover:bg-elevated hover:text-ink'
                "
                @click="viewMode = 'matches'"
              >
                <Swords class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span class="text-center">Kết quả vòng đấu</span>
              </button>
              <button
                type="button"
                class="inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-all duration-150 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"
                :class="
                  viewMode === 'standings'
                    ? 'border-accent bg-accent text-white shadow-sm'
                    : 'border-transparent text-muted hover:border-line-strong hover:bg-elevated hover:text-ink'
                "
                @click="viewMode = 'standings'"
              >
                <LayoutGrid class="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span class="text-center">Bảng xếp hạng giải</span>
              </button>
            </div>

            <div v-if="tournament.scoring_rule" class="flex flex-wrap gap-3 text-xs tabular-nums text-muted">
              <span>Win <strong class="text-win">{{ tournament.scoring_rule.win ?? 1 }}</strong></span>
              <span>Draw <strong class="text-draw">{{ tournament.scoring_rule.draw ?? 0.5 }}</strong></span>
              <span>Loss <strong class="text-loss">{{ tournament.scoring_rule.loss ?? 0 }}</strong></span>
              <span>BYE <strong class="text-accent">{{ tournament.scoring_rule.bye ?? 1 }}</strong></span>
            </div>
          </div>
        </div>
      </section>

      <!-- TAB 1: CHALLONGE-STYLE FINAL RESULTS + ROUNDS -->
      <div v-if="viewMode === 'matches'" class="space-y-6">
        <!-- Final Results Podium (Top 3 like Challonge) -->
        <section v-if="podiumPlayers.length > 0" class="space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="font-display text-lg font-bold uppercase tracking-wider text-ink">
              {{ tournament.status === 'completed' ? 'Final Results' : 'Tạm dẫn đầu' }}
            </h2>
            <span class="text-xs text-muted">
              Top {{ podiumPlayers.length }} / {{ standings.length }} người chơi
            </span>
          </div>

          <div class="grid grid-cols-1 gap-3 md:grid-cols-3">
            <NuxtLink
              v-for="(row, idx) in podiumPlayers"
              :key="row.player.documentId"
              :to="`/players/${row.player.documentId}`"
              class="group relative overflow-hidden rounded-xl border bg-surface p-4 transition-all duration-150 hover:-translate-y-0.5 hover:bg-elevated/60"
              :class="podiumCardClass(idx)"
            >
              <div class="h-0.5 w-full absolute inset-x-0 top-0" :class="podiumBarClass(idx)"></div>
              <div class="flex items-center gap-3.5">
                <div
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border font-display text-base font-bold tracking-wide"
                  :class="podiumBadgeClass(idx)"
                >
                  {{ idx === 0 ? '1ST' : idx === 1 ? '2ND' : '3RD' }}
                </div>

                <div class="min-w-0 flex-1">
                  <div class="truncate text-sm font-bold text-ink transition-colors group-hover:text-orange-400">
                    {{ row.player.name }}
                  </div>
                  <div class="mt-0.5 flex items-center gap-2 text-xs tabular-nums text-muted">
                    <span>{{ row.wins }} - {{ row.losses }} - {{ row.draws }}</span>
                    <span>·</span>
                    <span class="font-semibold text-ink-soft">{{ formatScoreFixed(row.totalPoints) }} điểm</span>
                  </div>
                </div>

                <Trophy class="h-4 w-4 shrink-0 opacity-75" :class="podiumIconClass(idx)" />
              </div>
            </NuxtLink>
          </div>
        </section>

        <!-- Round Match Cards -->
        <section v-if="roundsList.length > 0" class="space-y-5 sm:space-y-6">
          <div v-if="roundsList.length > 1" class="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              class="inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold transition-colors"
              :class="
                selectedRound === 'all'
                  ? 'border-accent/60 bg-accent/15 text-accent'
                  : 'border-line bg-surface text-muted hover:text-ink'
              "
              @click="selectedRound = 'all'"
            >
              Tất cả ({{ roundsList.length }})
            </button>
            <button
              v-for="rb in roundsList"
              :key="`filter-r-${rb.roundNumber}`"
              type="button"
              class="inline-flex h-8 items-center rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors"
              :class="
                selectedRound === rb.roundNumber
                  ? 'border-accent/60 bg-accent/15 text-accent'
                  : 'border-line bg-surface text-muted hover:text-ink'
              "
              @click="selectedRound = rb.roundNumber"
            >
              R{{ rb.roundNumber }}
            </button>
          </div>

          <div v-for="roundBlock in visibleRoundsList" :key="roundBlock.roundNumber" class="space-y-3">
            <div class="flex items-center gap-3">
              <div class="rounded-md border border-line-strong bg-elevated/70 px-3 py-1 font-display text-sm font-bold uppercase tracking-wider text-ink">
                Round {{ roundBlock.roundNumber }}
              </div>
              <div class="h-px flex-1 bg-line"></div>
              <span class="text-xs tabular-nums text-muted">{{ roundBlock.matches.length }} trận</span>
            </div>

            <div class="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              <div
                v-for="(match, mIdx) in roundBlock.matches"
                :key="match.key"
                class="flex items-stretch overflow-hidden rounded-lg border border-line-strong bg-surface shadow-sm"
              >
                <!-- Match number rail -->
                <div class="flex w-7 shrink-0 items-center justify-center border-r border-line bg-base/80 text-[11px] font-semibold tabular-nums text-muted">
                  {{ mIdx + 1 }}
                </div>

                <!-- 2 Competitors stacked -->
                <div class="min-w-0 flex-1 divide-y divide-line">
                  <!-- Competitor 1 -->
                  <div
                    class="flex items-center justify-between gap-2 px-3 py-2"
                    :class="match.p1.isWinner ? 'bg-orange-500/[0.06]' : ''"
                  >
                    <NuxtLink
                      v-if="match.p1.documentId"
                      :to="`/players/${match.p1.documentId}`"
                      class="min-w-0 flex-1 truncate text-xs font-semibold transition-colors hover:text-orange-400"
                      :class="match.p1.isWinner ? 'text-ink' : 'text-ink-soft'"
                    >
                      {{ match.p1.name }}
                    </NuxtLink>
                    <span v-else class="min-w-0 flex-1 truncate text-xs text-muted">{{ match.p1.name }}</span>

                    <span
                      class="flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded px-1.5 text-xs font-bold tabular-nums"
                      :class="scoreBoxClass(match.p1.result)"
                    >
                      {{ match.p1.displayScore }}
                    </span>
                  </div>

                  <!-- Competitor 2 -->
                  <div
                    class="flex items-center justify-between gap-2 px-3 py-2"
                    :class="match.p2?.isWinner ? 'bg-orange-500/[0.06]' : ''"
                  >
                    <template v-if="match.p2">
                      <NuxtLink
                        v-if="match.p2.documentId"
                        :to="`/players/${match.p2.documentId}`"
                        class="min-w-0 flex-1 truncate text-xs font-semibold transition-colors hover:text-orange-400"
                        :class="match.p2.isWinner ? 'text-ink' : 'text-ink-soft'"
                      >
                        {{ match.p2.name }}
                      </NuxtLink>
                      <span v-else class="min-w-0 flex-1 truncate text-xs text-muted">{{ match.p2.name }}</span>

                      <span
                        class="flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded px-1.5 text-xs font-bold tabular-nums"
                        :class="scoreBoxClass(match.p2.result)"
                      >
                        {{ match.p2.displayScore }}
                      </span>
                    </template>
                    <template v-else>
                      <span class="truncate text-xs italic text-muted">BYE</span>
                      <span class="flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded bg-elevated px-1.5 text-[10px] font-semibold text-muted">
                        —
                      </span>
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div v-else class="mahado-card px-6 py-12 text-center text-sm text-muted">
          Chưa có dữ liệu trận đấu nào cho giải này.
        </div>
      </div>

      <!-- TAB 2: SCORE MATRIX (STANDINGS) -->
      <ScoreMatrix
        v-else
        :scores="scores"
        :total-rounds="tournament.total_rounds"
        :scoring-rule="tournament.scoring_rule"
        :tournament-status="tournament.status"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  ArrowLeft,
  ArrowUpRight,
  LayoutGrid,
  Link2,
  RefreshCw,
  Swords,
  Trophy,
  Users,
} from 'lucide-vue-next';
import type { MatchResult, RoundScore } from '~/types';
import { useAuthStore } from '~/stores/auth';
import { useSeasonsStore } from '~/stores/seasons';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import { extractChallongeSlug, formatDateTime, formatScoreFixed, tierLabel } from '~/utils/format';

const route = useRoute();
const api = useApi();
const auth = useAuthStore();
const seasonsStore = useSeasonsStore();
const dataStore = useTournamentDataStore();

const tournamentId = computed(() => String(route.params.id));
const fetching = ref(false);
const errorMsg = ref('');
const viewMode = ref<'matches' | 'standings'>('matches');
const selectedRound = ref<number | 'all'>('all');

const showChallongeEditor = ref(false);
const challongeLinkInput = ref('');
const syncingChallonge = ref(false);
const syncFeedback = reactive<{ type: 'success' | 'error'; message: string }>({
  type: 'success',
  message: '',
});

function toggleChallongeEditor() {
  showChallongeEditor.value = !showChallongeEditor.value;
  if (showChallongeEditor.value) {
    challongeLinkInput.value =
      tournament.value?.challonge_url || tournament.value?.challonge_slug || '';
    syncFeedback.message = '';
  }
}

async function handleSyncChallonge() {
  if (!auth.isAdmin || !tournament.value) return;
  syncingChallonge.value = true;
  syncFeedback.message = '';
  try {
    const res = await api.importChallonge(tournament.value.documentId);
    dataStore.invalidateAll();
    await loadData(true);
    syncFeedback.type = 'success';
    syncFeedback.message =
      res.message ||
      `Đã đồng bộ ${res.participants_count} người chơi (${res.total_rounds} rounds) từ Challonge.`;
  } catch (err) {
    syncFeedback.type = 'error';
    syncFeedback.message = extractApiError(err);
  } finally {
    syncingChallonge.value = false;
  }
}

async function handleSaveAndSyncChallonge() {
  if (!auth.isAdmin || !tournament.value) return;
  const raw = challongeLinkInput.value.trim();
  const slug = extractChallongeSlug(raw);
  if (!slug) {
    syncFeedback.type = 'error';
    syncFeedback.message = 'Link hoặc slug Challonge không hợp lệ.';
    return;
  }

  const challongeUrl = raw.startsWith('http') ? raw : `https://challonge.com/${slug}`;
  syncingChallonge.value = true;
  syncFeedback.message = '';
  try {
    await api.updateTournament(tournament.value.documentId, {
      challonge_url: challongeUrl,
      challonge_slug: slug,
    });
    const res = await api.importChallonge(tournament.value.documentId, {
      challonge_url: challongeUrl,
      challonge_slug: slug,
    });
    showChallongeEditor.value = false;
    dataStore.invalidateAll();
    await loadData(true);
    syncFeedback.type = 'success';
    syncFeedback.message =
      res.message ||
      `Đã gắn link và đồng bộ ${res.participants_count} người chơi (${res.total_rounds} rounds) từ Challonge.`;
  } catch (err) {
    syncFeedback.type = 'error';
    syncFeedback.message = extractApiError(err);
  } finally {
    syncingChallonge.value = false;
  }
}

const cachedDetail = computed(() => dataStore.getCachedTournamentDetail(tournamentId.value));
const tournament = computed(() => cachedDetail.value?.tournament || null);
const scores = computed(() => cachedDetail.value?.scores || []);
const loading = computed(() => fetching.value && !cachedDetail.value);

const fromTier = computed(() => {
  const t = typeof route.query.fromTier === 'string' ? route.query.fromTier : '';
  return t === 'weekly' || t === 'monthly' || t === 'special' || t === 'major' || t === 'fun'
    ? t
    : '';
});

const backLink = computed(() =>
  fromTier.value ? { path: '/tournaments', query: { tier: fromTier.value } } : '/tournaments'
);

const backLabel = computed(() =>
  fromTier.value ? `Quay lại ${tierLabel(fromTier.value)}` : 'Quay lại danh sách giải'
);

const maxRoundCount = computed(() => {
  const fromScores = scores.value.reduce((acc, s) => Math.max(acc, s.round_number || 0), 0);
  return Math.max(tournament.value?.total_rounds || 0, fromScores);
});

const standings = computed(() => {
  const byPlayer = new Map<
    string,
    {
      player: { documentId: string; name: string };
      basePoints: number;
      wins: number;
      draws: number;
      losses: number;
    }
  >();

  for (const s of scores.value) {
    if (!s.player?.documentId) continue;
    let row = byPlayer.get(s.player.documentId);
    if (!row) {
      row = {
        player: { documentId: s.player.documentId, name: s.player.name },
        basePoints: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      };
      byPlayer.set(s.player.documentId, row);
    }
    row.basePoints += Number(s.points || 0);
    if (s.result === 'win') row.wins += 1;
    else if (s.result === 'draw') row.draws += 1;
    else if (s.result === 'loss') row.losses += 1;
  }

  const list = Array.from(byPlayer.values()).sort((a, b) => {
    if (b.basePoints !== a.basePoints) return b.basePoints - a.basePoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.player.name.localeCompare(b.player.name);
  });

  const top4Bonus = Number(tournament.value?.scoring_rule?.top4_bonus || 0);
  const top8Bonus = Number(tournament.value?.scoring_rule?.top8_bonus || 0);
  const isCompleted = tournament.value?.status === 'completed';

  return list.map((item, idx) => {
    let bonus = 0;
    if (isCompleted) {
      if (idx < 4) bonus = top4Bonus;
      else if (idx < 8) bonus = top8Bonus;
    }
    return {
      ...item,
      totalPoints: Math.round((item.basePoints + bonus) * 100) / 100,
    };
  });
});

const podiumPlayers = computed(() => standings.value.slice(0, 3));

function parseGameScores(note?: string | null): [number, number] | null {
  if (!note) return null;
  const m = note.trim().match(/^(?:Challonge:\s*)?(\d+)\s*-\s*(\d+)$/i);
  if (!m) return null;
  return [Number(m[1]), Number(m[2])];
}

function resolveDisplayScores(
  a: RoundScore,
  b?: RoundScore
): { s1: string; s2: string } {
  const pair = parseGameScores(a.note || b?.note);
  if (pair) {
    const high = String(Math.max(pair[0], pair[1]));
    const low = String(Math.min(pair[0], pair[1]));
    if (a.result === 'win') return { s1: high, s2: low };
    if (b?.result === 'win') return { s1: low, s2: high };
    return { s1: String(pair[0]), s2: String(pair[1]) };
  }

  const label = (r?: MatchResult) => {
    if (r === 'win') return 'W';
    if (r === 'loss') return 'L';
    if (r === 'draw') return 'D';
    if (r === 'bye') return 'BYE';
    return '—';
  };
  return { s1: label(a.result), s2: label(b?.result) };
}

interface ChallongeMatchCard {
  key: string;
  p1: {
    documentId: string | null;
    name: string;
    result: MatchResult;
    displayScore: string;
    isWinner: boolean;
  };
  p2: {
    documentId: string | null;
    name: string;
    result: MatchResult;
    displayScore: string;
    isWinner: boolean;
  } | null;
}

const roundsList = computed(() => {
  const byRound = new Map<number, RoundScore[]>();
  for (const s of scores.value) {
    const r = Number(s.round_number || 0);
    if (r < 1) continue;
    const arr = byRound.get(r) || [];
    arr.push(s);
    byRound.set(r, arr);
  }

  const roundNumbers = Array.from(byRound.keys()).sort((a, b) => a - b);

  return roundNumbers.map((roundNumber) => {
    const roundScores = byRound.get(roundNumber) || [];
    const used = new Set<string>();
    const matches: ChallongeMatchCard[] = [];

    for (let i = 0; i < roundScores.length; i++) {
      const a = roundScores[i];
      const aKey = a.documentId || `${i}`;
      if (used.has(aKey)) continue;
      used.add(aKey);

      const aName = a.player?.name || 'Player';
      if (a.result === 'bye') {
        matches.push({
          key: aKey,
          p1: {
            documentId: a.player?.documentId || null,
            name: aName,
            result: 'bye',
            displayScore: 'BYE',
            isWinner: true,
          },
          p2: null,
        });
        continue;
      }

      let partnerIdx = -1;
      for (let j = i + 1; j < roundScores.length; j++) {
        const cand = roundScores[j];
        const candKey = cand.documentId || `${j}`;
        if (used.has(candKey)) continue;
        const candName = cand.player?.name || '';
        const matchesOpponent =
          a.opponent_name &&
          candName.toLowerCase() === a.opponent_name.toLowerCase() &&
          (!cand.opponent_name || cand.opponent_name.toLowerCase() === aName.toLowerCase());
        if (matchesOpponent) {
          partnerIdx = j;
          break;
        }
      }

      if (partnerIdx !== -1) {
        const b = roundScores[partnerIdx];
        used.add(b.documentId || `${partnerIdx}`);
        const { s1, s2 } = resolveDisplayScores(a, b);
        matches.push({
          key: `${aKey}-${b.documentId || partnerIdx}`,
          p1: {
            documentId: a.player?.documentId || null,
            name: aName,
            result: a.result,
            displayScore: s1,
            isWinner: a.result === 'win',
          },
          p2: {
            documentId: b.player?.documentId || null,
            name: b.player?.name || a.opponent_name || 'Player',
            result: b.result,
            displayScore: s2,
            isWinner: b.result === 'win',
          },
        });
      } else {
        const oppResult: MatchResult =
          a.result === 'win' ? 'loss' : a.result === 'loss' ? 'win' : a.result;
        const fakeOpp = { result: oppResult, note: a.note } as RoundScore;
        const { s1, s2 } = resolveDisplayScores(a, fakeOpp);
        matches.push({
          key: aKey,
          p1: {
            documentId: a.player?.documentId || null,
            name: aName,
            result: a.result,
            displayScore: s1,
            isWinner: a.result === 'win',
          },
          p2: {
            documentId: null,
            name: a.opponent_name || 'Đối thủ chưa rõ',
            result: oppResult,
            displayScore: s2,
            isWinner: oppResult === 'win',
          },
        });
      }
    }

    return { roundNumber, matches };
  });
});

const visibleRoundsList = computed(() => {
  if (selectedRound.value === 'all') return roundsList.value;
  return roundsList.value.filter((r) => r.roundNumber === selectedRound.value);
});

function scoreBoxClass(result: MatchResult) {
  if (result === 'win' || result === 'bye') {
    return 'bg-orange-500 text-white';
  }
  if (result === 'draw') {
    return 'bg-draw/20 text-draw border border-draw/30';
  }
  return 'bg-elevated text-muted';
}

function podiumCardClass(idx: number) {
  if (idx === 0) return 'border-amber-500/50';
  if (idx === 1) return 'border-slate-400/45';
  return 'border-orange-500/45';
}

function podiumBarClass(idx: number) {
  if (idx === 0) return 'bg-amber-500';
  if (idx === 1) return 'bg-slate-400';
  return 'bg-orange-500';
}

function podiumBadgeClass(idx: number) {
  if (idx === 0) return 'border-amber-500/50 bg-amber-500/15 text-amber-500';
  if (idx === 1) return 'border-slate-400/45 bg-slate-400/15 text-slate-400';
  return 'border-orange-500/45 bg-orange-500/15 text-orange-400';
}

function podiumIconClass(idx: number) {
  if (idx === 0) return 'text-amber-500';
  if (idx === 1) return 'text-slate-400';
  return 'text-orange-400';
}

async function loadData(force = false) {
  errorMsg.value = '';
  const hasCache = Boolean(dataStore.getCachedTournamentDetail(tournamentId.value));
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    const detail = await dataStore.ensureTournamentDetail(tournamentId.value, { force });
    if (detail.tournament?.season?.documentId && seasonsStore.selectedSeasonId !== '') {
      seasonsStore.setSelectedSeason(detail.tournament.season.documentId);
    }
  } catch (err) {
    if (!hasCache) {
      errorMsg.value = extractApiError(err);
    }
  } finally {
    fetching.value = false;
  }
}

watch(tournamentId, (id) => {
  selectedRound.value = 'all';
  dataStore.activeRouteContext = { kind: 'tournament-detail', id };
  loadData(false);
});

onMounted(async () => {
  dataStore.activeRouteContext = { kind: 'tournament-detail', id: tournamentId.value };
  await loadData(false);
  dataStore.checkForUpdates();
});
</script>
