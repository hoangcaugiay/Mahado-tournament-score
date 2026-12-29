<template>
  <div class="space-y-6">
    <!-- Header -->
    <header class="space-y-1.5">
      <h1 class="mahado-display-title break-words">
        {{ activeGroupMeta ? activeGroupMeta.label : 'Danh sách giải đấu' }}
      </h1>
      <p class="break-words text-xs font-medium uppercase tracking-wider text-muted">
        {{ currentSeasonName }} · Tổng cộng {{ allSeasonTournaments.length }} giải đấu thuộc mùa này
      </p>
    </header>

    <!-- API Error full-screen state when no data is cached -->
    <ApiErrorState
      v-if="errorMsg && allSeasonTournaments.length === 0"
      :message="errorMsg"
      :retrying="fetching"
      @retry="loadTournaments(true)"
    />

    <!-- Filter Tabs + Search + List -->
    <template v-else>
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <div class="inline-flex max-w-full flex-wrap gap-1 self-start rounded-lg border border-line bg-surface p-1">
            <button
              v-for="tab in statusTabs"
              :key="tab.value"
              type="button"
              class="rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 sm:px-3"
              :class="
                filterStatus === tab.value
                  ? 'border-accent/60 bg-accent/15 text-accent'
                  : 'border-transparent text-muted hover:text-ink'
              "
              @click="filterStatus = tab.value"
            >
              {{ tab.label }}
            </button>
          </div>

          <div
            class="inline-flex max-w-full flex-wrap items-center gap-1 self-start rounded-lg border border-line bg-surface p-1"
            role="group"
            aria-label="Lọc theo format"
          >
            <button
              v-for="ft in formatFilterTabs"
              :key="ft.value"
              type="button"
              :aria-label="ft.value === 'all' ? ft.compactLabel : `Format ${ft.compactLabel}`"
              :title="ft.value === 'all' ? ft.compactLabel : `Format ${ft.compactLabel}`"
              class="inline-flex h-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors duration-100"
              :class="[ft.value === 'all' ? 'px-2.5' : 'px-2', formatPillClass(ft.value)]"
              @click="filterFormat = ft.value"
            >
              <span v-if="ft.value === 'all'">{{ ft.compactLabel }}</span>
              <FormatIcon v-else :format="ft.value" size="sm" />
            </button>
          </div>
        </div>

        <div class="relative w-full sm:w-64">
          <Search
            class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Tìm kiếm giải đấu..."
            class="mahado-input pl-9"
          />
        </div>
      </div>

      <div
        v-if="errorMsg"
        class="flex items-center justify-between gap-3 rounded-lg border border-loss/30 bg-loss/10 px-3.5 py-3 text-sm text-loss sm:px-4"
      >
        <span class="min-w-0 break-words">{{ errorMsg }}</span>
        <button type="button" class="shrink-0 text-xs font-semibold underline" @click="loadTournaments(true)">
          Thử lại
        </button>
      </div>

      <!-- Loading (only when no cache yet) -->
      <div v-if="loading" class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div v-for="i in 4" :key="i" class="mahado-card space-y-3 p-5">
          <div class="h-4 w-48 animate-pulse rounded bg-elevated"></div>
          <div class="h-12 animate-pulse rounded-lg bg-elevated"></div>
          <div class="h-3 w-32 animate-pulse rounded bg-elevated"></div>
        </div>
      </div>

    <!-- Empty -->
    <div v-else-if="filteredTournaments.length === 0" class="mahado-card px-5 py-14 text-center">
      <p class="text-sm font-medium text-ink">Chưa có giải đấu nào khớp bộ lọc</p>
      <p class="mt-1 text-xs text-muted">
        Thử chọn ngạch giải hoặc mùa giải khác từ mục lục bên trái.
      </p>
    </div>

    <!-- Grouped by tier when viewing "02 Tất cả giải đấu" -->
    <div v-else-if="!activeTierFilter" class="space-y-7">
      <section v-for="group in groupedTournaments" :key="group.meta.key" class="space-y-3">
        <h2 class="font-display text-base font-bold uppercase tracking-wider text-ink-soft">
          <span class="tabular-nums">{{ group.index }}</span>
          <span class="mx-1.5 text-muted">·</span>
          {{ group.meta.label }}
        </h2>

        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TournamentRowCard
            v-for="t in group.items"
            :key="t.documentId"
            :tournament="t"
            :to="tournamentLink(t.documentId)"
          />
        </div>
      </section>
    </div>

      <!-- Flat list when a specific tier is selected -->
      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TournamentRowCard
          v-for="t in filteredTournaments"
          :key="t.documentId"
          :tournament="t"
          :to="tournamentLink(t.documentId, activeTierFilter)"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import { useSeasonsStore } from '~/stores/seasons';
import { useFormatsStore } from '~/stores/formats';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import type { Tournament, TournamentFormatFilter, TournamentStatus } from '~/types';
import {
  matchesFormatFilter,
  matchesTierFilter,
  SIDEBAR_TIER_GROUPS,
  tierToGroupKey,
} from '~/utils/format';

const route = useRoute();
const seasonsStore = useSeasonsStore();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();

const formatFilterTabs = computed(() => [
  { value: 'all', compactLabel: 'Tất cả' },
  ...formatsStore.activeFormats.map((f) => ({ value: f.slug, compactLabel: f.name })),
]);

const filterStatus = ref<TournamentStatus | ''>('');
const filterFormat = ref<TournamentFormatFilter>('all');
const searchQuery = ref('');
const fetching = ref(false);
const errorMsg = ref('');

const statusTabs: Array<{ label: string; value: TournamentStatus | '' }> = [
  { label: 'Tất cả', value: '' },
  { label: 'Đang diễn ra', value: 'ongoing' },
  { label: 'Đã kết thúc', value: 'completed' },
  { label: 'Sắp diễn ra', value: 'upcoming' },
];

const activeSeasonId = computed(() => seasonsStore.selectedSeasonId || undefined);

const allSeasonTournaments = computed(
  () => dataStore.getCachedTournaments(activeSeasonId.value) || []
);

const loading = computed(
  () => fetching.value && dataStore.getCachedTournaments(activeSeasonId.value) === null
);

const activeTierFilter = computed(() => {
  const q = typeof route.query.tier === 'string' ? route.query.tier : '';
  if (q === 'weekly' || q === 'monthly' || q === 'special' || q === 'major' || q === 'fun') {
    return q;
  }
  return '';
});

const activeGroupMeta = computed(() => {
  if (!activeTierFilter.value) return null;
  if (activeTierFilter.value === 'major' || activeTierFilter.value === 'fun') {
    return SIDEBAR_TIER_GROUPS.find((g) => g.key === 'special') || null;
  }
  return SIDEBAR_TIER_GROUPS.find((g) => g.key === activeTierFilter.value) || null;
});

const currentSeasonName = computed(() => {
  if (!activeSeasonId.value) return 'Tất cả mùa giải';
  return (
    seasonsStore.seasons.find((s) => s.documentId === activeSeasonId.value)?.name ||
    'Mùa giải hiện tại'
  );
});

const filteredTournaments = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return allSeasonTournaments.value.filter((t) => {
    if (activeTierFilter.value && !matchesTierFilter(t.tier, activeTierFilter.value)) {
      return false;
    }
    if (!matchesFormatFilter(t.format, filterFormat.value)) return false;
    if (filterStatus.value && t.status !== filterStatus.value) return false;
    if (q && !t.name.toLowerCase().includes(q)) return false;
    return true;
  });
});

function formatPillClass(value: TournamentFormatFilter) {
  if (filterFormat.value !== value) {
    return 'border-transparent text-muted opacity-70 hover:border-line hover:bg-elevated/50 hover:text-ink hover:opacity-100';
  }
  if (value === 'all') {
    return 'border-accent/60 bg-accent/15 text-accent shadow-sm ring-1 ring-accent/25 opacity-100';
  }
  return formatsStore.getFormatPalette(value).activeTabClass;
}

const groupedTournaments = computed(() => {
  const groups = SIDEBAR_TIER_GROUPS.map((meta) => ({
    meta,
    items: filteredTournaments.value.filter((t) => tierToGroupKey(t.tier) === meta.key),
  })).filter((g) => g.items.length > 0);

  return groups.map((g, idx) => ({
    ...g,
    index: String(idx + 1).padStart(2, '0'),
  }));
});

function tournamentLink(documentId: string, fromTier?: string) {
  if (fromTier) {
    return { path: `/tournaments/${documentId}`, query: { fromTier } };
  }
  return `/tournaments/${documentId}`;
}

async function loadTournaments(force = false) {
  errorMsg.value = '';
  const hasCache = dataStore.getCachedTournaments(activeSeasonId.value) !== null;
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    await dataStore.ensureTournaments(activeSeasonId.value, { force });
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    fetching.value = false;
  }
}

watch(
  () => seasonsStore.selectedSeasonId,
  (nextId, prevId) => {
    dataStore.activeRouteContext = { kind: 'tournaments', seasonId: nextId || undefined };
    if (nextId !== prevId) {
      loadTournaments(false);
    }
  }
);

onMounted(async () => {
  dataStore.activeRouteContext = {
    kind: 'tournaments',
    seasonId: activeSeasonId.value,
  };
  try {
    await seasonsStore.fetchSeasons();
  } catch {
    // Non-blocking
  }
  await loadTournaments(false);
  dataStore.checkForUpdates();
});
</script>
