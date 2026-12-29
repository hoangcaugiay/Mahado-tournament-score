<template>
  <div class="space-y-6">
    <!-- Editorial header -->
    <header class="space-y-1.5">
      <h1 class="mahado-display-title break-words">Bảng xếp hạng</h1>
      <p class="min-h-[1rem] break-words text-xs font-medium uppercase tracking-wider text-muted">
        <template v-if="season">
          {{ season.name }} ·
          {{ season.start_date ? `Bắt đầu ${formatDate(season.start_date)}` : 'Chưa bắt đầu' }}
        </template>
        <span v-else-if="loading" class="inline-block h-3 w-44 animate-pulse rounded bg-elevated align-middle"></span>
      </p>
      <p class="min-h-[1rem] break-words text-xs text-muted">
        <span v-if="loading" class="inline-block h-3.5 w-64 animate-pulse rounded bg-elevated align-middle"></span>
        <template v-else>
          <span>{{ seasonStatusSummary }}</span>
          <span
            v-if="selectedFormat !== 'all'"
            class="inline-flex items-center gap-1 align-middle"
          >
            <span>·</span>
            <FormatIcon :format="selectedFormat" size="xs" />
          </span>
          <span class="tabular-nums"> · {{ leaderboardData?.stats?.total_players ?? 0 }} người chơi tham gia</span>
          <span class="tabular-nums"> · {{ leaderboardData?.stats?.total_tournaments ?? 0 }} giải đấu đã đấu</span>
          <span class="tabular-nums"> · {{ leaderboardData?.stats?.total_matches ?? 0 }} trận</span>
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

    <!-- 3-Mode Format Segmented Tabs + Export / Import -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div
        role="tablist"
        aria-label="Lọc bảng xếp hạng theo format"
        class="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-line bg-surface p-1"
      >
        <button
          v-for="tab in formatTabs"
          :key="tab.value"
          type="button"
          role="tab"
          :aria-selected="selectedFormat === tab.value"
          :aria-label="tab.value === 'all' ? tab.label : `Format ${tab.label}`"
          :title="tab.value === 'all' ? tab.label : `Format ${tab.label}`"
          class="inline-flex h-8 items-center justify-center gap-2 rounded-lg border text-xs font-bold uppercase tracking-wider transition-colors duration-100"
          :class="[tab.value === 'all' ? 'px-2.5 sm:px-3.5' : 'px-2.5 sm:px-3', formatTabClass(tab.value)]"
          @click="selectFormat(tab.value)"
        >
          <span v-if="tab.value === 'all'">{{ tab.label }}</span>
          <FormatIcon v-else :format="tab.value" size="sm" />
        </button>
      </div>

      <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
        <!-- Public Export Dropdown -->
        <div ref="exportMenuRef" class="relative">
          <button
            type="button"
            class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-ink-soft transition-colors hover:border-accent/50 hover:bg-elevated hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            :disabled="!leaderboardData || leaderboardData.leaderboard.length === 0"
            aria-haspopup="menu"
            :aria-expanded="exportMenuOpen"
            @click="exportMenuOpen = !exportMenuOpen"
          >
            <Download class="h-3.5 w-3.5" />
            <span>Export</span>
            <ChevronDown class="h-3 w-3 opacity-70" />
          </button>

          <Transition name="dropdown-pop">
            <div
              v-if="exportMenuOpen"
              role="menu"
              class="absolute left-0 top-full z-30 mt-1.5 w-48 overflow-hidden rounded-lg border border-line-strong bg-surface py-1 shadow-xl sm:left-auto sm:right-0"
            >
              <button
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-elevated"
                @click="handleExportLeaderboard('csv')"
              >
                <Download class="h-3.5 w-3.5 text-accent" />
                <span>Export CSV (Excel)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-elevated"
                @click="handleExportLeaderboard('json')"
              >
                <Download class="h-3.5 w-3.5 text-purple-400" />
                <span>Export JSON (Backup)</span>
              </button>
              <button
                type="button"
                role="menuitem"
                class="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-elevated"
                @click="handleExportLeaderboard('pdf')"
              >
                <FileText class="h-3.5 w-3.5 text-win" />
                <span>Export PDF (In / Lưu)</span>
              </button>
            </div>
          </Transition>
        </div>

        <!-- Admin-only Import BXH -->
        <button
          v-if="auth.isAdmin"
          type="button"
          class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/15 px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent/20"
          @click="importModalOpen = true"
        >
          <Upload class="h-3.5 w-3.5" />
          <span>Import BXH</span>
        </button>
      </div>
    </div>

    <div
      v-if="actionNotice.message"
      class="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium sm:px-4"
      :class="
        actionNotice.type === 'success'
          ? 'border-win/35 bg-win/10 text-win'
          : 'border-loss/35 bg-loss/10 text-loss'
      "
    >
      <span class="min-w-0 break-words">{{ actionNotice.message }}</span>
      <button type="button" class="shrink-0 underline opacity-80 hover:opacity-100" @click="actionNotice.message = ''">
        Đóng
      </button>
    </div>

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
        class="flex items-center justify-between gap-3 rounded-lg border border-loss/30 bg-loss/10 px-3.5 py-3 text-sm text-loss sm:px-4"
      >
        <span class="min-w-0 break-words">{{ errorMsg }}</span>
        <button type="button" class="shrink-0 text-xs font-semibold underline" @click="loadData(true)">
          Thử lại
        </button>
      </div>

      <LeaderboardTable
        :entries="leaderboardData?.leaderboard || []"
        :loading="loading"
        :format-mode="selectedFormat"
      />
    </template>

    <LeaderboardImportModal
      v-if="auth.isAdmin"
      :open="importModalOpen"
      :seasons="seasonsStore.seasons"
      :default-season-id="seasonsStore.selectedSeasonId"
      :default-format="selectedFormat"
      @close="importModalOpen = false"
      @imported="handleLeaderboardImported"
    />
  </div>
</template>

<script setup lang="ts">
import { ChevronDown, Download, FileText, Upload } from 'lucide-vue-next';
import type { TournamentFormatFilter } from '~/types';
import { useAuthStore } from '~/stores/auth';
import { useSeasonsStore } from '~/stores/seasons';
import { useFormatsStore } from '~/stores/formats';
import { useTournamentDataStore } from '~/stores/tournamentData';
import { extractApiError } from '~/composables/useApi';
import { formatDate, formatScoreFixed } from '~/utils/format';
import {
  buildLeaderboardPrintHtml,
  downloadTextFile,
  exportLeaderboardToCsv,
  exportLeaderboardToJson,
  printHtmlAsPdf,
} from '~/utils/exportImport';

const auth = useAuthStore();
const seasonsStore = useSeasonsStore();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();

const exportMenuOpen = ref(false);
const exportMenuRef = ref<HTMLElement | null>(null);
const importModalOpen = ref(false);
const actionNotice = reactive<{ type: 'success' | 'error'; message: string }>({
  type: 'success',
  message: '',
});

function handleExportLeaderboard(type: 'csv' | 'json' | 'pdf') {
  exportMenuOpen.value = false;
  const data = leaderboardData.value;
  if (!data || data.leaderboard.length === 0) return;

  const seasonSlug = data.season?.slug || 'season';
  const fmtSlug = selectedFormat.value || 'all';
  if (type === 'csv') {
    downloadTextFile(
      `mahado-leaderboard-${seasonSlug}-${fmtSlug}.csv`,
      exportLeaderboardToCsv(data, formatsStore.activeFormats),
      'text/csv;charset=utf-8'
    );
    actionNotice.type = 'success';
    actionNotice.message = `Đã xuất bảng xếp hạng (${data.leaderboard.length} người chơi) ra file CSV.`;
  } else if (type === 'json') {
    downloadTextFile(
      `mahado-leaderboard-${seasonSlug}-${fmtSlug}.json`,
      exportLeaderboardToJson(data),
      'application/json;charset=utf-8'
    );
    actionNotice.type = 'success';
    actionNotice.message = `Đã xuất bảng xếp hạng (${data.leaderboard.length} người chơi) ra file JSON.`;
  } else {
    printHtmlAsPdf(buildLeaderboardPrintHtml(data, formatsStore.activeFormats));
    actionNotice.type = 'success';
    actionNotice.message = `Đã mở hộp thoại lưu PDF cho bảng xếp hạng (${data.leaderboard.length} người chơi).`;
  }
}

async function handleLeaderboardImported(res: { message: string }) {
  importModalOpen.value = false;
  dataStore.invalidateAll();
  await loadData(true);
  actionNotice.type = 'success';
  actionNotice.message = res.message;
}

function handleDocumentClick(e: MouseEvent) {
  if (!exportMenuOpen.value) return;
  if (exportMenuRef.value && !exportMenuRef.value.contains(e.target as Node)) {
    exportMenuOpen.value = false;
  }
}

const formatTabs = computed(() => [
  { value: 'all', label: `TỔNG (${formatsStore.activeFormats.length} FORMAT)` },
  ...formatsStore.activeFormats.map((f) => ({ value: f.slug, label: f.name })),
]);

const errorMsg = ref('');
const fetching = ref(false);
const selectedFormat = ref<TournamentFormatFilter>('all');

const activeSeasonId = computed(() => seasonsStore.selectedSeasonId || undefined);

const leaderboardData = computed(() =>
  dataStore.getCachedLeaderboard(activeSeasonId.value, selectedFormat.value)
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

function formatTabClass(value: TournamentFormatFilter) {
  if (selectedFormat.value !== value) {
    return 'border-transparent text-muted opacity-70 hover:border-line hover:bg-elevated/60 hover:text-ink hover:opacity-100';
  }
  if (value === 'all') {
    return 'border-accent/60 bg-accent/15 text-accent shadow-sm ring-1 ring-accent/25 opacity-100';
  }
  return formatsStore.getFormatPalette(value).activeTabClass;
}

function selectFormat(format: TournamentFormatFilter) {
  if (selectedFormat.value === format) return;
  selectedFormat.value = format;
  dataStore.activeRouteContext = {
    kind: 'leaderboard',
    seasonId: activeSeasonId.value,
    format,
  };
  loadData(false);
}

async function loadData(force = false) {
  errorMsg.value = '';
  const fmt = selectedFormat.value;
  const hasCache = Boolean(dataStore.getCachedLeaderboard(activeSeasonId.value, fmt));
  if (!hasCache || force) {
    fetching.value = true;
  }
  try {
    const res = await dataStore.ensureLeaderboard(activeSeasonId.value, { force, format: fmt });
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
    dataStore.activeRouteContext = {
      kind: 'leaderboard',
      seasonId: nextId || undefined,
      format: selectedFormat.value,
    };
    if (nextId !== prevId) {
      loadData(false);
    }
  }
);

onMounted(async () => {
  document.addEventListener('click', handleDocumentClick);
  dataStore.activeRouteContext = {
    kind: 'leaderboard',
    seasonId: activeSeasonId.value,
    format: selectedFormat.value,
  };
  try {
    await seasonsStore.fetchSeasons();
  } catch {
    // Non-blocking; ensureLeaderboard will report connection error if needed
  }
  await loadData(false);
  dataStore.checkForUpdates();
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick);
});
</script>
