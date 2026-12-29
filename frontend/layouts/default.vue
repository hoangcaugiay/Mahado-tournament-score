<template>
  <div class="flex min-h-screen flex-col bg-base text-ink">
    <Navbar />
    <main class="min-w-0 flex-1">
      <div v-if="isSplitPage" class="flex flex-col lg:flex-row">
        <SidebarNav
          :seasons="seasonsStore.seasons"
          :season-id="seasonsStore.selectedSeasonId"
          :allow-all-seasons="allowAllSeasons"
          :players-count="sidebarPlayersCount"
          :highlight-tier="sidebarHighlightTier"
          @update:season-id="handleSeasonChange"
        />
        <div class="min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <slot />
        </div>
      </div>
      <div v-else class="mx-auto w-full max-w-[1280px] px-3 py-5 sm:px-6 sm:py-7 lg:px-8">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { useSeasonsStore } from '~/stores/seasons';
import { useFormatsStore } from '~/stores/formats';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { tierToGroupKey } from '~/utils/format';

const route = useRoute();
const seasonsStore = useSeasonsStore();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();
const sidebar = useSidebar();
const mobileInit = useState<boolean>('mahado-sidebar-mobile-init', () => false);

const isSplitPage = computed(
  () =>
    route.path === '/' ||
    route.path === '/calendar' ||
    route.path === '/leaderboard' ||
    route.path.startsWith('/tournaments')
);

const allowAllSeasons = computed(
  () => route.path === '/tournaments' || route.path === '/calendar'
);

const sidebarHighlightTier = computed(() => {
  if (!route.path.startsWith('/tournaments')) return '';
  if (route.params.id) {
    const fromTier =
      typeof route.query.fromTier === 'string' ? route.query.fromTier : '';
    if (fromTier) return fromTier;
    const cached = dataStore.getCachedTournamentDetail(String(route.params.id));
    if (cached?.tournament) return tierToGroupKey(cached.tournament.tier);
    return '';
  }
  return '';
});

const sidebarPlayersCount = computed(() => {
  const seasonId = seasonsStore.selectedSeasonId;
  if (!seasonId) return undefined;
  const currentSeason = seasonsStore.seasons.find((s) => s.documentId === seasonId);
  if (!currentSeason) return undefined;

  const lb = dataStore.getCachedLeaderboard(seasonId);
  if (lb?.stats?.total_players !== undefined) {
    return lb.stats.total_players;
  }
  const list = dataStore.getCachedTournaments(seasonId);
  if (list) {
    const ids = new Set<string>();
    for (const t of list) {
      for (const s of t.round_scores || []) {
        if (s.player?.documentId) ids.add(s.player.documentId);
      }
    }
    return ids.size;
  }
  return undefined;
});

async function handleSeasonChange(seasonId: string) {
  seasonsStore.setSelectedSeason(seasonId);
  if (route.params.id) {
    await navigateTo('/tournaments');
  }
}

let pollTimer: ReturnType<typeof setInterval> | null = null;

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    dataStore.checkForUpdates();
  }
}

onMounted(async () => {
  if (!mobileInit.value) {
    mobileInit.value = true;
    if (window.innerWidth < 1024) {
      sidebar.close();
    }
  }
  try {
    await Promise.all([seasonsStore.fetchSeasons(), formatsStore.fetchFormats()]);
  } catch {
    // Pages handle and surface API errors if backend is unreachable
  }
  await dataStore.checkForUpdates({ force: true });

  document.addEventListener('visibilitychange', handleVisibilityChange);
  pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible') {
      dataStore.checkForUpdates();
    }
  }, 30_000);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
});
</script>
