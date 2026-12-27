<template>
  <div class="space-y-7">
    <NuxtLink
      :to="backLink"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
    >
      <ArrowLeft class="h-4 w-4" />
      {{ backLabel }}
    </NuxtLink>

    <div v-if="loading" class="space-y-3">
      <div class="h-8 w-72 animate-pulse rounded bg-elevated"></div>
      <div class="h-4 w-56 animate-pulse rounded bg-elevated"></div>
    </div>

    <div v-else-if="errorMsg || !tournament" class="mahado-card px-4 py-14 text-center text-sm text-loss">
      {{ errorMsg || 'Không tìm thấy giải đấu.' }}
    </div>

    <template v-else>
      <header class="space-y-4">
        <div class="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0 space-y-2.5">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 font-display text-xs font-bold uppercase tracking-wider text-accent">
                {{ tierLabel(tournament.tier) }}
              </span>
              <StatusBadge :status="tournament.status" />
              <span v-if="tournament.season" class="text-xs font-medium text-muted">
                {{ tournament.season.name }}
              </span>
            </div>

            <h1 class="mahado-display-title">{{ tournament.name }}</h1>

            <p class="text-sm tabular-nums text-muted">
              {{ formatDateTime(tournament.start_date) }} · {{ tournament.total_rounds || 0 }} round ·
              {{ uniquePlayersCount }} người chơi
            </p>
          </div>

          <a
            v-if="tournament.challonge_url"
            :href="tournament.challonge_url"
            target="_blank"
            rel="noopener noreferrer"
            class="mahado-btn-primary shrink-0 self-start"
          >
            Mở trên Challonge
            <ExternalLink class="h-4 w-4" />
          </a>
        </div>

        <dl
          v-if="tournament.scoring_rule"
          class="flex flex-wrap gap-x-8 gap-y-2 border-y border-line py-3.5 text-sm"
        >
          <div v-for="item in scoringItems" :key="item.label" class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">{{ item.label }}</dt>
            <dd class="font-semibold tabular-nums text-ink">{{ item.value }}</dd>
          </div>
        </dl>
      </header>

      <section class="space-y-3">
        <h2 class="font-display text-lg font-bold uppercase tracking-wide text-ink">
          Ma trận điểm từng round
        </h2>
        <ScoreMatrix
          :scores="scores"
          :total-rounds="tournament.total_rounds"
          :scoring-rule="tournament.scoring_rule"
          :tournament-status="tournament.status"
        />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, ExternalLink } from 'lucide-vue-next';
import { extractApiError } from '~/composables/useApi';
import type { RoundScore, Tournament } from '~/types';
import { formatDateTime, tierLabel } from '~/utils/format';

const route = useRoute();
const api = useApi();

const tournament = ref<Tournament | null>(null);
const scores = ref<RoundScore[]>([]);
const loading = ref(true);
const errorMsg = ref('');

const fromTier = computed(() => {
  const t = typeof route.query.fromTier === 'string' ? route.query.fromTier : '';
  return t === 'weekly' || t === 'monthly' || t === 'major' || t === 'fun' ? t : '';
});

const backLink = computed(() =>
  fromTier.value ? { path: '/tournaments', query: { tier: fromTier.value } } : '/tournaments'
);

const backLabel = computed(() =>
  fromTier.value ? `Quay lại ${tierLabel(fromTier.value)}` : 'Quay lại danh sách giải đấu'
);

const uniquePlayersCount = computed(() => {
  const ids = new Set<string>();
  for (const s of scores.value) {
    if (s.player?.documentId) ids.add(s.player.documentId);
  }
  return ids.size;
});

const scoringItems = computed(() => {
  const rule = tournament.value?.scoring_rule;
  if (!rule) return [];
  const items = [
    { label: 'Thắng', value: `+${rule.win ?? 1}` },
    { label: 'Hòa', value: `+${rule.draw ?? 0.5}` },
    { label: 'Thua', value: `${rule.loss ?? 0}` },
  ];
  if ((rule.bye ?? 0) > 0) items.push({ label: 'Bye', value: `+${rule.bye}` });
  if ((rule.top4_bonus ?? 0) > 0) items.push({ label: 'Bonus Top 4', value: `+${rule.top4_bonus}` });
  if ((rule.top8_bonus ?? 0) > 0) items.push({ label: 'Bonus Top 5–8', value: `+${rule.top8_bonus}` });
  return items;
});

async function loadData() {
  loading.value = true;
  errorMsg.value = '';
  try {
    const id = String(route.params.id);
    const [tRes, scoreRows] = await Promise.all([
      api.getTournamentById(id),
      api.getAllRoundScores(id),
    ]);
    tournament.value = tRes.data;
    scores.value = scoreRows;
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    loading.value = false;
  }
}

onMounted(loadData);
</script>
