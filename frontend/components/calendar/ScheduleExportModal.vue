<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-export-title"
        @click.self="emit('close')"
      >
        <div
          class="modal-panel flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
            <div class="min-w-0 flex-1">
              <div class="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                Chọn mùa &amp; khoảng thời gian để xuất file
              </div>
              <h2
                id="schedule-export-title"
                class="mt-0.5 break-words font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-2xl"
              >
                Export Lịch giải đấu
              </h2>
            </div>

            <button
              type="button"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated/60 text-muted transition-colors duration-100 hover:border-accent/50 hover:text-ink"
              aria-label="Đóng"
              @click="emit('close')"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <div class="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
            <!-- Season Selector -->
            <div class="min-w-0 space-y-1.5">
              <label for="export-schedule-season" class="mahado-label">Mùa giải cần Export</label>
              <select
                id="export-schedule-season"
                v-model="exportSeasonId"
                class="mahado-input min-w-0 truncate"
              >
                <option value="">Tất cả mùa giải</option>
                <option v-for="s in seasons" :key="s.documentId" :value="s.documentId">
                  {{ s.name }}{{ s.status === 'active' ? ' (Đang diễn ra)' : s.status === 'upcoming' ? ' (Sắp diễn ra)' : ' (Đã kết thúc)' }}
                </option>
              </select>
              <p v-if="seasonDateHint" class="text-[11px] tabular-nums text-accent">
                {{ seasonDateHint }}
              </p>
            </div>

            <!-- Exact Date Range (auto-applies immediately + auto-fills from selected season's start/end dates) -->
            <div class="rounded-xl border border-line bg-base/45 p-3">
              <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Khoảng ngày Export (tự lọc theo ngày)
                </span>
                <button
                  v-if="dateFrom || dateTo"
                  type="button"
                  class="text-[11px] font-medium text-muted hover:text-ink"
                  @click="clearDateRange"
                >
                  Xóa lọc ngày
                </button>
              </div>
              <div class="grid grid-cols-1 gap-2 sm:flex sm:items-center">
                <input
                  v-model="dateFrom"
                  type="date"
                  aria-label="Từ ngày"
                  class="mahado-input min-w-0 py-1.5 text-xs tabular-nums sm:w-auto sm:flex-1"
                />
                <span class="hidden text-xs text-muted sm:inline">→</span>
                <input
                  v-model="dateTo"
                  type="date"
                  aria-label="Đến ngày"
                  class="mahado-input min-w-0 py-1.5 text-xs tabular-nums sm:w-auto sm:flex-1"
                />
              </div>
            </div>

            <!-- Quick action presets & Month pills -->
            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="mahado-label mb-0">Tháng cần Export ({{ selectedMonths.length }})</span>
                <div class="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    class="rounded-md border border-line bg-base/70 px-2.5 py-1 font-medium text-ink-soft transition-colors duration-100 hover:border-accent/50 hover:text-ink"
                    @click="selectCurrentMonthOnly"
                  >
                    Tháng đang xem
                  </button>
                  <button
                    type="button"
                    class="rounded-md border border-line bg-base/70 px-2.5 py-1 font-medium text-ink-soft transition-colors duration-100 hover:border-accent/50 hover:text-ink"
                    @click="selectAllMonths"
                  >
                    Chọn tất cả
                  </button>
                  <button
                    type="button"
                    class="rounded-md border border-line bg-base/70 px-2.5 py-1 font-medium text-muted transition-colors duration-100 hover:border-loss/40 hover:text-loss"
                    @click="selectedMonths = []"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>

              <div v-if="loadingSeason" class="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
                <div v-for="i in 3" :key="i" class="h-9 animate-pulse rounded-lg bg-elevated"></div>
              </div>
              <div v-else class="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:grid-cols-3">
                <button
                  v-for="opt in monthOptions"
                  :key="opt.monthKey"
                  type="button"
                  class="flex min-w-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors duration-100 sm:px-3"
                  :class="
                    selectedMonths.includes(opt.monthKey)
                      ? 'border-accent/60 bg-accent/15 text-accent ring-1 ring-accent/25'
                      : 'border-line bg-base/60 text-ink-soft hover:border-line-strong hover:text-ink'
                  "
                  @click="toggleMonth(opt.monthKey)"
                >
                  <span class="min-w-0 tabular-nums min-[360px]:truncate">{{ opt.label }}</span>
                  <span
                    class="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                    :class="
                      selectedMonths.includes(opt.monthKey)
                        ? 'bg-accent/20 text-accent'
                        : 'bg-elevated text-muted'
                    "
                  >
                    {{ opt.count }}
                  </span>
                </button>
              </div>
            </div>

            <!-- Toolbar Filter Toggle -->
            <label
              v-if="hasActiveFilters"
              class="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-base/50 px-3 py-2.5 text-xs text-ink-soft"
            >
              <input
                v-model="respectToolbarFilters"
                type="checkbox"
                class="h-4 w-4 shrink-0 rounded border-line accent-sky-500"
              />
              <span>Chỉ xuất các giải khớp bộ lọc Ngạch / Format đang chọn</span>
            </label>

            <!-- Summary count -->
            <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-sidebar/50 px-3.5 py-2.5 text-xs">
              <span class="text-muted">Tổng giải đấu sẽ xuất:</span>
              <span class="font-display text-base font-bold tabular-nums text-ink">
                {{ exportList.length }} giải đấu
              </span>
            </div>
          </div>

          <!-- Footer: Format Actions -->
          <div class="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
            <button
              type="button"
              class="mahado-btn-secondary w-full sm:w-auto"
              @click="emit('close')"
            >
              Đóng
            </button>

            <div class="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                class="mahado-action-btn mahado-action-accent flex-1 whitespace-nowrap px-2.5 py-2 text-xs font-semibold sm:flex-initial sm:px-3"
                :disabled="exportList.length === 0"
                @click="runExport('csv')"
              >
                <Download class="h-3.5 w-3.5 shrink-0" />
                <span>CSV (Excel)</span>
              </button>
              <button
                type="button"
                class="mahado-action-btn mahado-action-neutral flex-1 whitespace-nowrap px-2.5 py-2 text-xs font-semibold sm:flex-initial sm:px-3"
                :disabled="exportList.length === 0"
                @click="runExport('json')"
              >
                <Download class="h-3.5 w-3.5 shrink-0 text-purple-400" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                class="mahado-action-btn mahado-action-win flex-1 whitespace-nowrap px-2.5 py-2 text-xs font-semibold sm:flex-initial sm:px-3"
                :disabled="exportList.length === 0"
                @click="runExport('pdf')"
              >
                <FileText class="h-3.5 w-3.5 shrink-0" />
                <span>Xuất PDF</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { Download, FileText, X } from 'lucide-vue-next';
import { useTournamentDataStore } from '~/stores/tournamentData';
import type { Season, Tournament } from '~/types';
import { matchesCalendarTierFilter, toVnDateKey, type CalendarTierFilter } from '~/utils/calendar';
import { formatDate, matchesFormatFilter } from '~/utils/format';
import {
  buildScheduleExportFilename,
  buildSchedulePrintHtml,
  downloadTextFile,
  exportScheduleToCsv,
  exportScheduleToJson,
  extractAvailableScheduleMonths,
  filterTournamentsByDateRange,
  filterTournamentsByMonths,
  printHtmlAsPdf,
} from '~/utils/exportImport';

const props = defineProps<{
  open: boolean;
  seasons: Season[];
  defaultSeasonId?: string;
  tierFilter?: CalendarTierFilter;
  formatFilter?: string;
  currentYear: number;
  currentMonth: number;
}>();

const emit = defineEmits<{
  close: [];
  exported: [message: string];
}>();

const dataStore = useTournamentDataStore();

const exportSeasonId = ref('');
const loadingSeason = ref(false);
const respectToolbarFilters = ref(true);
const selectedMonths = ref<string[]>([]);
const dateFrom = ref('');
const dateTo = ref('');
let suppressDateWatch = false;

const hasActiveFilters = computed(
  () =>
    (Boolean(props.tierFilter) && props.tierFilter !== 'all') ||
    (Boolean(props.formatFilter) && props.formatFilter !== 'all')
);

const currentMonthKey = computed(
  () => `${String(props.currentYear).padStart(4, '0')}-${String(props.currentMonth).padStart(2, '0')}`
);

const selectedSeasonObj = computed(
  () => props.seasons.find((s) => s.documentId === exportSeasonId.value) || null
);

const activeSeasonName = computed(() =>
  selectedSeasonObj.value ? selectedSeasonObj.value.name : 'Tất cả mùa giải'
);

const seasonDateHint = computed(() => {
  const s = selectedSeasonObj.value;
  if (!s || (!s.start_date && !s.end_date)) return '';
  const startLabel = s.start_date ? formatDate(s.start_date) : '—';
  const endLabel = s.end_date ? formatDate(s.end_date) : '—';
  return `Thời gian mùa: ${startLabel} → ${endLabel}`;
});

const rawSeasonTournaments = computed<Tournament[]>(
  () => dataStore.getCachedTournaments(exportSeasonId.value || undefined) || []
);

const sourceTournaments = computed(() => {
  const base = rawSeasonTournaments.value;
  if (!hasActiveFilters.value || !respectToolbarFilters.value) return base;
  return base.filter(
    (t) =>
      matchesCalendarTierFilter(t.tier, props.tierFilter || 'all') &&
      matchesFormatFilter(t.format, props.formatFilter || 'all')
  );
});

const monthOptions = computed(() =>
  extractAvailableScheduleMonths(sourceTournaments.value, currentMonthKey.value)
);

const exportList = computed(() => {
  const byMonths = filterTournamentsByMonths(sourceTournaments.value, selectedMonths.value);
  return filterTournamentsByDateRange(byMonths, dateFrom.value, dateTo.value);
});

function syncMonthsForDateRange(fromKey: string, toKey: string) {
  if (!fromKey && !toKey) {
    selectedMonths.value = monthOptions.value.map((m) => m.monthKey);
    return;
  }
  const f = (fromKey || toKey).slice(0, 7);
  const t = (toKey || fromKey).slice(0, 7);
  const start = f <= t ? f : t;
  const end = f <= t ? t : f;
  selectedMonths.value = monthOptions.value
    .map((m) => m.monthKey)
    .filter((mk) => mk >= start && mk <= end);
}

function applySeasonDefaults() {
  const s = selectedSeasonObj.value;
  const sStart = toVnDateKey(s?.start_date);
  const sEnd = toVnDateKey(s?.end_date);

  suppressDateWatch = true;
  if (sStart || sEnd) {
    dateFrom.value = sStart;
    dateTo.value = sEnd;
    syncMonthsForDateRange(sStart, sEnd);
  } else {
    dateFrom.value = '';
    dateTo.value = '';
    selectedMonths.value = monthOptions.value.map((m) => m.monthKey);
  }
  nextTick(() => {
    suppressDateWatch = false;
  });
}

function selectCurrentMonthOnly() {
  suppressDateWatch = true;
  dateFrom.value = '';
  dateTo.value = '';
  selectedMonths.value = [currentMonthKey.value];
  nextTick(() => {
    suppressDateWatch = false;
  });
}

function selectAllMonths() {
  suppressDateWatch = true;
  dateFrom.value = '';
  dateTo.value = '';
  selectedMonths.value = monthOptions.value.map((m) => m.monthKey);
  nextTick(() => {
    suppressDateWatch = false;
  });
}

function clearDateRange() {
  suppressDateWatch = true;
  dateFrom.value = '';
  dateTo.value = '';
  selectedMonths.value = monthOptions.value.map((m) => m.monthKey);
  nextTick(() => {
    suppressDateWatch = false;
  });
}

function toggleMonth(mk: string) {
  if (selectedMonths.value.includes(mk)) {
    selectedMonths.value = selectedMonths.value.filter((m) => m !== mk);
  } else {
    selectedMonths.value = [...selectedMonths.value, mk].sort();
  }
}

watch([dateFrom, dateTo], ([nextFrom, nextTo]) => {
  if (suppressDateWatch) return;
  syncMonthsForDateRange(nextFrom, nextTo);
});

watch(exportSeasonId, async (nextSeasonId) => {
  if (!props.open) return;
  const key = nextSeasonId || undefined;
  if (dataStore.getCachedTournaments(key) === null) {
    loadingSeason.value = true;
    try {
      await dataStore.ensureTournaments(key);
    } finally {
      loadingSeason.value = false;
    }
  }
  applySeasonDefaults();
});

function runExport(ext: 'csv' | 'json' | 'pdf') {
  const list = exportList.value;
  if (list.length === 0) return;

  if (ext === 'pdf') {
    const rangeDesc =
      dateFrom.value || dateTo.value
        ? `${dateFrom.value || '...'} → ${dateTo.value || '...'}`
        : `${selectedMonths.value.length} tháng đã chọn`;
    const html = buildSchedulePrintHtml(list, {
      seasonName: activeSeasonName.value,
      monthsLabel: rangeDesc,
    });
    printHtmlAsPdf(html);
    emit('exported', `Đã mở hộp thoại lưu PDF cho ${list.length} giải đấu.`);
    emit('close');
    return;
  }

  const filename = buildScheduleExportFilename(
    selectedMonths.value,
    ext,
    dateFrom.value,
    dateTo.value
  );
  if (ext === 'csv') {
    downloadTextFile(
      filename,
      exportScheduleToCsv(list, { seasons: props.seasons }),
      'text/csv;charset=utf-8'
    );
  } else {
    downloadTextFile(
      filename,
      exportScheduleToJson(list, {
        seasonName: activeSeasonName.value,
        season: selectedSeasonObj.value,
        seasons: exportSeasonId.value ? undefined : props.seasons,
      }),
      'application/json;charset=utf-8'
    );
  }

  emit('exported', `Đã xuất ${list.length} giải đấu ra file ${ext.toUpperCase()}.`);
  emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    emit('close');
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      respectToolbarFilters.value = true;
      exportSeasonId.value = props.defaultSeasonId || '';
      const key = exportSeasonId.value || undefined;
      if (dataStore.getCachedTournaments(key) === null) {
        loadingSeason.value = true;
        try {
          await dataStore.ensureTournaments(key);
        } finally {
          loadingSeason.value = false;
        }
      }
      applySeasonDefaults();
    }
    if (typeof window === 'undefined') return;
    if (isOpen) window.addEventListener('keydown', handleKeydown);
    else window.removeEventListener('keydown', handleKeydown);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});
</script>
