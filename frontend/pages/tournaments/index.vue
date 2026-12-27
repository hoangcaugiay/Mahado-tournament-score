<template>
  <div class="flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-10">
    <SidebarNav
      :seasons="seasonsStore.seasons"
      :season-id="filterSeasonId"
      :tournaments="allSeasonTournaments"
      allow-all-seasons
      @update:season-id="handleSeasonChange"
    />

    <div class="min-w-0 flex-1 space-y-6">
      <!-- Editorial header -->
      <header class="space-y-4">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div class="space-y-2">
            <div class="font-display text-xs font-bold uppercase tracking-[0.16em] text-accent">
              {{ activeTierMeta ? `Ngạch · ${activeTierMeta.shortLabel}` : '02 · Hệ thống giải đấu' }}
            </div>
            <h1 class="mahado-display-title">
              {{ activeTierMeta ? activeTierMeta.label : 'Giải đấu' }}
            </h1>
            <p class="text-sm text-muted">
              {{
                activeTierMeta
                  ? activeTierMeta.description
                  : 'Danh sách giải đấu được phân nhóm theo từng ngạch trong mùa.'
              }}
            </p>
          </div>

          <div class="mahado-segment self-start sm:self-auto">
            <button
              v-for="tab in statusTabs"
              :key="tab.value"
              type="button"
              class="mahado-segment-item"
              :class="{ 'mahado-segment-item-active': filterStatus === tab.value }"
              @click="filterStatus = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <dl class="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-y border-line py-3 text-sm">
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Tổng giải</dt>
            <dd class="font-display text-lg font-bold leading-none tabular-nums text-ink">
              {{ filteredTournaments.length }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Đang diễn ra</dt>
            <dd class="font-display text-lg font-bold leading-none tabular-nums text-win">
              {{ ongoingCount }}
            </dd>
          </div>
          <div class="flex items-baseline gap-2">
            <dt class="text-xs font-medium uppercase tracking-wider text-muted">Đã kết thúc</dt>
            <dd class="font-display text-lg font-bold leading-none tabular-nums text-muted">
              {{ completedCount }}
            </dd>
          </div>
        </dl>
      </header>

      <!-- Error -->
      <div
        v-if="errorMsg"
        class="rounded-lg border border-loss/30 bg-loss/10 px-4 py-3 text-sm text-loss"
      >
        {{ errorMsg }}
      </div>

      <!-- Loading -->
      <div v-if="loading" class="mahado-card divide-y divide-line overflow-hidden">
        <div v-for="i in 4" :key="i" class="flex items-center justify-between gap-4 px-4 py-4">
          <div class="space-y-2 flex-1">
            <div class="h-4 w-56 animate-pulse rounded bg-elevated"></div>
            <div class="h-3 w-40 animate-pulse rounded bg-elevated"></div>
          </div>
          <div class="h-5 w-20 animate-pulse rounded bg-elevated"></div>
        </div>
      </div>

      <!-- Empty -->
      <div v-else-if="filteredTournaments.length === 0" class="mahado-card px-4 py-14 text-center">
        <p class="text-sm font-medium text-ink">Chưa có giải đấu nào khớp bộ lọc</p>
        <p class="mt-1 text-xs text-muted">
          Chọn ngạch giải hoặc mùa giải khác từ mục lục bên trái.
        </p>
      </div>

      <!-- Grouped by tier when viewing "All" -->
      <div v-else-if="!activeTier" class="space-y-8">
        <section v-for="group in groupedTournaments" :key="group.tier.value" class="space-y-3">
          <div class="flex items-baseline justify-between gap-3 border-b border-line pb-2">
            <h2 class="font-display text-xl font-bold uppercase tracking-wide text-ink">
              <span class="mr-2 text-accent tabular-nums">{{ group.index }}</span>
              <span class="mr-2 text-muted">·</span>
              {{ group.tier.label }}
            </h2>
            <span class="text-xs font-medium tabular-nums text-muted">
              {{ group.items.length }} giải
            </span>
          </div>

          <div class="mahado-card divide-y divide-line overflow-hidden">
            <NuxtLink
              v-for="t in group.items"
              :key="t.documentId"
              :to="tournamentLink(t.documentId)"
              class="group flex flex-col gap-3 px-4 py-4 transition-colors duration-150 hover:bg-elevated/60 sm:flex-row sm:items-center sm:gap-5"
            >
              <div class="shrink-0 text-xs font-medium tabular-nums text-muted sm:w-28">
                <div>{{ formatDate(t.start_date) }}</div>
                <div v-if="t.season" class="mt-0.5 truncate text-[11px] opacity-80">
                  {{ t.season.name }}
                </div>
              </div>

              <div class="min-w-0 flex-1 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold text-ink transition-colors group-hover:text-accent">
                    {{ t.name }}
                  </span>
                </div>
                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <Users class="h-3.5 w-3.5" />
                    {{ getSummary(t).playersCount }} người chơi
                  </span>
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <Layers class="h-3.5 w-3.5" />
                    {{ t.total_rounds || 0 }} round
                  </span>
                  <span
                    v-if="getSummary(t).winnerName"
                    class="inline-flex items-center gap-1 font-medium text-gold"
                  >
                    <Trophy class="h-3.5 w-3.5" />
                    {{ getSummary(t).winnerName }}
                  </span>
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-3">
                <StatusBadge :status="t.status" />
                <ChevronRight
                  class="hidden h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent sm:block"
                />
              </div>
            </NuxtLink>
          </div>
        </section>
      </div>

      <!-- Flat list when a specific tier is selected -->
      <div v-else class="mahado-card divide-y divide-line overflow-hidden">
        <NuxtLink
          v-for="t in filteredTournaments"
          :key="t.documentId"
          :to="tournamentLink(t.documentId, activeTier)"
          class="group flex flex-col gap-3 px-4 py-4 transition-colors duration-150 hover:bg-elevated/60 sm:flex-row sm:items-center sm:gap-5"
        >
          <div class="shrink-0 text-xs font-medium tabular-nums text-muted sm:w-28">
            <div>{{ formatDate(t.start_date) }}</div>
            <div v-if="t.season" class="mt-0.5 truncate text-[11px] opacity-80">
              {{ t.season.name }}
            </div>
          </div>

          <div class="min-w-0 flex-1 space-y-1">
            <div class="font-semibold text-ink transition-colors group-hover:text-accent">
              {{ t.name }}
            </div>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span class="inline-flex items-center gap-1 tabular-nums">
                <Users class="h-3.5 w-3.5" />
                {{ getSummary(t).playersCount }} người chơi
              </span>
              <span class="inline-flex items-center gap-1 tabular-nums">
                <Layers class="h-3.5 w-3.5" />
                {{ t.total_rounds || 0 }} round
              </span>
              <span
                v-if="getSummary(t).winnerName"
                class="inline-flex items-center gap-1 font-medium text-gold"
              >
                <Trophy class="h-3.5 w-3.5" />
                {{ getSummary(t).winnerName }}
              </span>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-3">
            <StatusBadge :status="t.status" />
            <ChevronRight
              class="hidden h-4 w-4 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent sm:block"
            />
          </div>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ChevronRight, Layers, Trophy, Users } from 'lucide-vue-next';
import { useSeasonsStore } from '~/stores/seasons';
import { extractApiError } from '~/composables/useApi';
import type { Tournament, TournamentStatus, TournamentTier } from '~/types';
import {
  computeTournamentSummary,
  formatDate,
  normalizeTier,
  TOURNAMENT_TIERS,
} from '~/utils/format';

const route = useRoute();
const api = useApi();
const seasonsStore = useSeasonsStore();

const filterSeasonId = ref('');
const filterStatus = ref<TournamentStatus | ''>('');
const allSeasonTournaments = ref<Tournament[]>([]);
const loading = ref(true);
const errorMsg = ref('');

const statusTabs: Array<{ label: string; value: TournamentStatus | '' }> = [
  { label: 'Tất cả', value: '' },
  { label: 'Đang diễn ra', value: 'ongoing' },
  { label: 'Sắp diễn ra', value: 'upcoming' },
  { label: 'Đã kết thúc', value: 'completed' },
];

const activeTier = computed<TournamentTier | ''>(() => {
  const q = typeof route.query.tier === 'string' ? route.query.tier : '';
  if (q === 'weekly' || q === 'monthly' || q === 'major' || q === 'fun') return q;
  return '';
});

const activeTierMeta = computed(() =>
  activeTier.value ? TOURNAMENT_TIERS.find((t) => t.value === activeTier.value) || null : null
);

const filteredTournaments = computed(() =>
  allSeasonTournaments.value.filter((t) => {
    if (activeTier.value && normalizeTier(t.tier) !== activeTier.value) return false;
    if (filterStatus.value && t.status !== filterStatus.value) return false;
    return true;
  })
);

const ongoingCount = computed(
  () => filteredTournaments.value.filter((t) => t.status === 'ongoing').length
);

const completedCount = computed(
  () => filteredTournaments.value.filter((t) => t.status === 'completed').length
);

const groupedTournaments = computed(() => {
  const groups = TOURNAMENT_TIERS.map((tier) => ({
    tier,
    items: filteredTournaments.value.filter((t) => normalizeTier(t.tier) === tier.value),
  })).filter((g) => g.items.length > 0);

  return groups.map((g, idx) => ({
    ...g,
    index: String(idx + 1).padStart(2, '0'),
  }));
});

function getSummary(t: Tournament) {
  return computeTournamentSummary(t);
}

function tournamentLink(documentId: string, fromTier?: TournamentTier) {
  if (fromTier) {
    return { path: `/tournaments/${documentId}`, query: { fromTier } };
  }
  return `/tournaments/${documentId}`;
}

async function loadTournaments() {
  loading.value = true;
  errorMsg.value = '';
  try {
    const res = await api.getTournaments({
      seasonId: filterSeasonId.value || undefined,
    });
    allSeasonTournaments.value = res.data || [];
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    loading.value = false;
  }
}

async function handleSeasonChange(seasonId: string) {
  filterSeasonId.value = seasonId;
  if (seasonId) seasonsStore.setSelectedSeason(seasonId);
  await loadTournaments();
}

onMounted(async () => {
  try {
    await seasonsStore.fetchSeasons(true);
  } catch {
    // Non-blocking
  }
  await loadTournaments();
});
</script>
