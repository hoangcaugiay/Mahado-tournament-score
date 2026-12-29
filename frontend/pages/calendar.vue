<template>
  <div class="min-w-0 space-y-3.5 sm:space-y-6">
    <!-- Page Header -->
    <header class="space-y-1 sm:space-y-1.5">
      <h1 class="mahado-display-title">LỊCH GIẢI ĐẤU</h1>
      <p class="break-words text-xs font-medium uppercase tracking-wider tabular-nums text-muted">
        {{ currentSeasonName }} · THÁNG {{ paddedMonth }} / {{ currentYear }}
      </p>
    </header>

    <!-- Initial load failure when no cache exists -->
    <ApiErrorState
      v-if="errorMsg && allSeasonTournaments.length === 0 && !fetching"
      :message="errorMsg"
      :retrying="fetching"
      @retry="loadTournaments(true)"
    />

    <template v-else>
      <!-- Non-blocking error banner if cached data is already displayed -->
      <div
        v-if="errorMsg"
        class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-loss/30 bg-loss/10 px-3.5 py-2.5 text-sm text-loss sm:gap-3 sm:px-4 sm:py-3"
      >
        <span class="min-w-0 flex-1 break-words">{{ errorMsg }}</span>
        <button
          type="button"
          class="shrink-0 text-xs font-semibold underline"
          @click="loadTournaments(true)"
        >
          Thử lại
        </button>
      </div>

      <!-- 4 KPI Stat Cards (unfiltered season/scope tournaments) -->
      <CalendarStats
        :tournaments="allSeasonTournaments"
        :month="currentMonth"
        :year="currentYear"
        :season-players-count="seasonPlayersCountFallback"
        :loading="loading"
      />

      <!-- Calendar Toolbar -->
      <CalendarToolbar
        :year="currentYear"
        :month="currentMonth"
        :tier-filter="tierFilter"
        :format-filter="formatFilter"
        :is-admin="auth.isAdmin"
        @prev-month="goToPrevMonth"
        @next-month="goToNextMonth"
        @today="goToToday"
        @update:tier-filter="tierFilter = $event"
        @update:format-filter="formatFilter = $event"
        @create="openCreateModal()"
        @import="openImportModal"
        @export="openExportModal"
      />

      <!-- Main 2-Column Layout: 70% Month Grid / 30% Day Detail Panel -->
      <div class="grid min-w-0 grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(320px,3fr)]">
        <CalendarGrid
          :year="currentYear"
          :month="currentMonth"
          :selected-date-key="selectedDateKey"
          :today-key="todayKey"
          :tournaments-by-date="tournamentsByDate"
          :is-admin="auth.isAdmin"
          :loading="loading"
          :moving-tournament-id="movingTournamentId"
          :actions-disabled="isMutatingCalendar"
          :move-target-tournament="moveModeTournament"
          @select-date="handleSelectDate"
          @add-on-date="openCreateModal"
          @move-tournament="handleMoveTournament"
          @delete-tournament="requestDelete"
          @cancel-move-mode="cancelMoveMode"
        />

        <CalendarDayPanel
          :date-key="selectedDateKey"
          :today-key="todayKey"
          :tournaments="selectedDayTournaments"
          :is-admin="auth.isAdmin"
          :moving-tournament-id="movingTournamentId"
          :actions-disabled="isMutatingCalendar"
          :move-target-id="moveModeTournament?.documentId ?? null"
          @create-on-date="openCreateModal"
          @edit="openEditModal"
          @delete="requestDelete"
          @start-move="startMoveMode"
        />
      </div>
    </template>

    <!-- Admin Create / Edit Schedule Modal -->
    <TournamentScheduleModal
      v-if="auth.isAdmin"
      :open="modalOpen"
      :tournament="editingTournament"
      :default-date-key="modalDefaultDateKey"
      :seasons="seasonsStore.seasons"
      :default-season-id="seasonsStore.selectedSeasonId"
      :saving="savingModal"
      :error-message="modalError"
      @close="closeModal"
      @submit="handleModalSubmit"
    />

    <!-- Admin Import Schedule Modal -->
    <ScheduleImportModal
      v-if="auth.isAdmin"
      :open="importModalOpen"
      :seasons="seasonsStore.seasons"
      :default-season-id="seasonsStore.selectedSeasonId"
      @close="importModalOpen = false"
      @imported="handleScheduleImported"
    />

    <!-- Public / Admin Multi-month Export Schedule Modal -->
    <ScheduleExportModal
      :open="exportModalOpen"
      :seasons="seasonsStore.seasons"
      :default-season-id="seasonsStore.selectedSeasonId"
      :tier-filter="tierFilter"
      :format-filter="formatFilter"
      :current-year="currentYear"
      :current-month="currentMonth"
      @close="exportModalOpen = false"
      @exported="(msg) => showToast('success', msg)"
    />

    <!-- Admin Delete Confirmation Modal -->
    <Teleport to="body">
      <Transition name="modal-fade">
        <div
          v-if="auth.isAdmin && deleteTarget"
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tournament-modal-title"
          @click.self="closeDeleteModal"
        >
          <div
            class="modal-panel flex max-h-[92dvh] w-full max-w-md flex-col space-y-4 overflow-y-auto rounded-2xl border border-line-strong bg-surface p-4 shadow-xl sm:p-5"
          >
            <div class="flex items-start gap-3">
              <div
                class="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-loss/30 bg-loss/10 text-loss"
              >
                <AlertTriangle class="h-5 w-5" />
              </div>
              <div class="min-w-0 flex-1">
                <h2
                  id="delete-tournament-modal-title"
                  class="font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-2xl"
                >
                  Xóa hoặc gỡ giải khỏi ngày?
                </h2>
                <p class="mt-1 break-words text-sm leading-relaxed text-ink-soft">
                  Bạn đang thao tác với giải
                  <strong class="text-ink">{{ deleteTarget.name }}</strong>
                  <template v-if="toVnDateKey(deleteTarget.start_date)">
                    (ngày
                    <strong class="tabular-nums text-ink">
                      {{ formatVnDayMonth(toVnDateKey(deleteTarget.start_date)) }}
                    </strong>)
                  </template>.
                  Bạn có thể gỡ giải khỏi lịch ngày mà vẫn giữ dữ liệu, hoặc xóa vĩnh viễn giải đấu.
                </p>
                <p
                  v-if="(deleteTarget.round_scores?.length ?? 0) > 0"
                  class="mt-2 rounded-lg border border-loss/30 bg-loss/10 px-3 py-2 text-xs leading-relaxed text-loss"
                >
                  Giải đấu này đã có {{ deleteTarget.round_scores?.length }} bản ghi điểm vòng đấu.
                  Nếu chọn <strong>Xác nhận xóa</strong>, tất cả dữ liệu điểm vòng đấu liên quan cũng sẽ bị xóa.
                </p>
              </div>
            </div>

            <div class="flex flex-col-reverse gap-2 border-t border-line pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              <button
                type="button"
                class="mahado-btn-secondary w-full sm:w-auto"
                :disabled="deleting"
                @click="closeDeleteModal"
              >
                Hủy
              </button>
              <button
                type="button"
                class="mahado-btn-secondary w-full sm:w-auto"
                :disabled="deleting"
                @click="confirmUnschedule"
              >
                <Loader2 v-if="deleting" class="h-4 w-4 animate-spin" />
                <CalendarOff v-else class="h-4 w-4" />
                <span>Gỡ khỏi ngày</span>
              </button>
              <button
                type="button"
                class="mahado-btn-danger w-full sm:w-auto"
                :disabled="deleting"
                @click="confirmDelete"
              >
                <Loader2 v-if="deleting" class="h-4 w-4 animate-spin" />
                <Trash2 v-else class="h-4 w-4" />
                <span>{{ deleting ? 'Đang xóa...' : 'Xác nhận xóa' }}</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Floating Toast -->
    <Teleport to="body">
      <Transition name="dropdown-pop">
        <div
          v-if="toast.message"
          class="fixed inset-x-3 bottom-4 z-50 flex items-center justify-between gap-3 rounded-lg border bg-surface px-3.5 py-2.5 text-sm shadow-xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-md sm:px-4 sm:py-3"
          :class="
            toast.type === 'success'
              ? 'border-win/40 text-win'
              : 'border-loss/40 text-loss'
          "
          role="status"
          aria-live="polite"
        >
          <div class="flex min-w-0 flex-1 items-center gap-2">
            <CheckCircle2 v-if="toast.type === 'success'" class="h-4 w-4 shrink-0" />
            <AlertCircle v-else class="h-4 w-4 shrink-0" />
            <span class="min-w-0 break-words">{{ toast.message }}</span>
          </div>
          <button
            type="button"
            class="shrink-0 text-xs font-semibold opacity-80 hover:opacity-100"
            @click="clearToast"
          >
            Đóng
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import {
  AlertCircle,
  AlertTriangle,
  CalendarOff,
  CheckCircle2,
  Loader2,
  Trash2,
} from 'lucide-vue-next';
import CalendarDayPanel from '~/components/calendar/CalendarDayPanel.vue';
import CalendarGrid from '~/components/calendar/CalendarGrid.vue';
import CalendarStats from '~/components/calendar/CalendarStats.vue';
import CalendarToolbar from '~/components/calendar/CalendarToolbar.vue';
import ScheduleExportModal from '~/components/calendar/ScheduleExportModal.vue';
import ScheduleImportModal from '~/components/calendar/ScheduleImportModal.vue';
import TournamentScheduleModal, {
  type TournamentScheduleSubmitPayload,
} from '~/components/calendar/TournamentScheduleModal.vue';
import { extractApiError, useApi } from '~/composables/useApi';
import { useAuthStore } from '~/stores/auth';
import { useSeasonsStore } from '~/stores/seasons';
import { useTournamentDataStore } from '~/stores/tournamentData';
import type { Season, Tournament } from '~/types';
import {
  computeMovedTournamentStartDate,
  formatVnDayMonth,
  getVnCurrentYearMonth,
  getVnTodayDateKey,
  isSameVnDate,
  matchesCalendarTierFilter,
  resolveSeasonCalendarView,
  toVnDateKey,
  type CalendarTierFilter,
} from '~/utils/calendar';

useHead({
  title: 'Lịch giải đấu - Mahado Score',
});

const api = useApi();
const auth = useAuthStore();
const seasonsStore = useSeasonsStore();
const dataStore = useTournamentDataStore();

const todayKey = ref(getVnTodayDateKey());
const initialYm = getVnCurrentYearMonth();
const currentYear = ref(initialYm.year);
const currentMonth = ref(initialYm.month);
const selectedDateKey = ref(todayKey.value);
const tierFilter = ref<CalendarTierFilter>('all');
const formatFilter = ref<string>('all');

const fetching = ref(false);
const errorMsg = ref('');

const modalOpen = ref(false);
const editingTournament = ref<Tournament | null>(null);
const modalDefaultDateKey = ref(todayKey.value);
const savingModal = ref(false);
const modalError = ref('');

const deleteTarget = ref<Tournament | null>(null);
const deleting = ref(false);
const importModalOpen = ref(false);
const exportModalOpen = ref(false);
const movingTournamentId = ref<string | null>(null);
const moveModeTournament = ref<Tournament | null>(null);
const isMutatingCalendar = computed(() =>
  Boolean(movingTournamentId.value || deleting.value || savingModal.value)
);

const toast = reactive<{
  type: 'success' | 'error';
  message: string;
}>({
  type: 'success',
  message: '',
});
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const activeSeasonId = computed(() => seasonsStore.selectedSeasonId || undefined);

const selectedSeasonObj = computed<Season | null>(() => {
  if (!seasonsStore.selectedSeasonId) return null;
  return (
    seasonsStore.seasons.find((s) => s.documentId === seasonsStore.selectedSeasonId) ||
    null
  );
});

const hasUserNavigated = ref(false);
let lastAppliedSeasonKey: string | null = null;

function applySeasonCalendarView() {
  const view = resolveSeasonCalendarView(selectedSeasonObj.value);
  todayKey.value = view.todayKey;
  currentYear.value = view.year;
  currentMonth.value = view.month;
  selectedDateKey.value = view.selectedDateKey;
}

const paddedMonth = computed(() => String(currentMonth.value).padStart(2, '0'));

const currentSeasonName = computed(() => {
  if (!activeSeasonId.value) return 'Tất cả mùa giải';
  return (
    seasonsStore.seasons.find((s) => s.documentId === activeSeasonId.value)?.name ||
    'Mùa giải hiện tại'
  );
});

const allSeasonTournaments = computed(
  () => dataStore.getCachedTournaments(activeSeasonId.value) || []
);

const loading = computed(
  () => fetching.value && dataStore.getCachedTournaments(activeSeasonId.value) === null
);

const seasonPlayersCountFallback = computed(() => {
  if (!activeSeasonId.value) return undefined;
  const cachedLb = dataStore.getCachedLeaderboard(activeSeasonId.value);
  if (!cachedLb) return undefined;
  return cachedLb.stats?.total_players ?? cachedLb.leaderboard.length;
});

const filteredTournaments = computed(() =>
  allSeasonTournaments.value.filter(
    (t) =>
      matchesCalendarTierFilter(t.tier, tierFilter.value) &&
      matchesFormatFilter(t.format, formatFilter.value)
  )
);

const tournamentsByDate = computed<Record<string, Tournament[]>>(() => {
  const map: Record<string, Tournament[]> = {};
  for (const t of filteredTournaments.value) {
    const key = toVnDateKey(t.start_date);
    if (!key) continue;
    if (!map[key]) map[key] = [];
    map[key].push(t);
  }
  for (const key of Object.keys(map)) {
    if (map[key].length > 1) {
      map[key].sort((a, b) => {
        const timeA = a.start_date ? Date.parse(a.start_date) : Number.MAX_SAFE_INTEGER;
        const timeB = b.start_date ? Date.parse(b.start_date) : Number.MAX_SAFE_INTEGER;
        if (timeA !== timeB) return timeA - timeB;
        return (a.name || '').localeCompare(b.name || '');
      });
    }
  }
  return map;
});

const selectedDayTournaments = computed(
  () => tournamentsByDate.value[selectedDateKey.value] || []
);

function syncSelectedDateForMonth(year: number, month: number) {
  const currentVn = getVnCurrentYearMonth();
  if (year === currentVn.year && month === currentVn.month) {
    selectedDateKey.value = todayKey.value;
    return;
  }

  const monthPrefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-`;

  const filteredDateKeys = Object.keys(tournamentsByDate.value)
    .filter((k) => k.startsWith(monthPrefix))
    .sort();
  if (filteredDateKeys.length > 0) {
    selectedDateKey.value = filteredDateKeys[0];
    return;
  }

  const seasonDateKeys = allSeasonTournaments.value
    .map((t) => toVnDateKey(t.start_date))
    .filter((k) => k.startsWith(monthPrefix))
    .sort();
  if (seasonDateKeys.length > 0) {
    selectedDateKey.value = seasonDateKeys[0];
    return;
  }

  selectedDateKey.value = `${monthPrefix}01`;
}

function goToPrevMonth() {
  hasUserNavigated.value = true;
  let nextYear = currentYear.value;
  let nextMonth = currentMonth.value - 1;
  if (nextMonth < 1) {
    nextMonth = 12;
    nextYear -= 1;
  }
  currentYear.value = nextYear;
  currentMonth.value = nextMonth;
  syncSelectedDateForMonth(nextYear, nextMonth);
}

function goToNextMonth() {
  hasUserNavigated.value = true;
  let nextYear = currentYear.value;
  let nextMonth = currentMonth.value + 1;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear += 1;
  }
  currentYear.value = nextYear;
  currentMonth.value = nextMonth;
  syncSelectedDateForMonth(nextYear, nextMonth);
}

function goToToday() {
  hasUserNavigated.value = true;
  todayKey.value = getVnTodayDateKey();
  const ym = getVnCurrentYearMonth();
  currentYear.value = ym.year;
  currentMonth.value = ym.month;
  selectedDateKey.value = todayKey.value;
}

function handleSelectDate(dateKey: string) {
  hasUserNavigated.value = true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    if (y !== currentYear.value || m !== currentMonth.value) {
      currentYear.value = y;
      currentMonth.value = m;
    }
  }
  selectedDateKey.value = dateKey;
}

function clearToast() {
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  toast.message = '';
}

function showToast(type: 'success' | 'error', message: string) {
  clearToast();
  toast.type = type;
  toast.message = message;
  toastTimer = setTimeout(() => {
    toast.message = '';
    toastTimer = null;
  }, 4000);
}

async function handleScheduleImported(res: { message: string; errors?: string[] }) {
  importModalOpen.value = false;
  dataStore.invalidateAll();
  await dataStore.ensureTournaments(activeSeasonId.value, { force: true });
  if (res.errors && res.errors.length > 0) {
    const previewErrors = res.errors.slice(0, 3).join(' | ');
    const more = res.errors.length > 3 ? ` (+${res.errors.length - 3} lỗi khác)` : '';
    showToast('error', `${res.message} Chi tiết: ${previewErrors}${more}`);
    return;
  }
  showToast('success', res.message);
}

function openCreateModal(dateKey?: string) {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;
  moveModeTournament.value = null;
  editingTournament.value = null;
  modalDefaultDateKey.value = dateKey || selectedDateKey.value || todayKey.value;
  modalError.value = '';
  modalOpen.value = true;
}

function openEditModal(tournament: Tournament) {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;
  moveModeTournament.value = null;
  editingTournament.value = tournament;
  modalDefaultDateKey.value =
    toVnDateKey(tournament.start_date) || selectedDateKey.value || todayKey.value;
  modalError.value = '';
  modalOpen.value = true;
}

function openImportModal() {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;
  moveModeTournament.value = null;
  importModalOpen.value = true;
}

function openExportModal() {
  moveModeTournament.value = null;
  exportModalOpen.value = true;
}

function closeModal() {
  if (savingModal.value) return;
  modalOpen.value = false;
  editingTournament.value = null;
  modalError.value = '';
}

async function handleModalSubmit(payload: TournamentScheduleSubmitPayload) {
  if (!auth.isAdmin) return;
  savingModal.value = true;
  modalError.value = '';

  try {
    let successMsg = '';
    if (editingTournament.value) {
      const { scoring_rule: _omit, ...updatePayload } = payload;
      await api.updateTournament(editingTournament.value.documentId, updatePayload);
      successMsg = `Đã cập nhật lịch giải "${payload.name}".`;
    } else {
      const res = await api.createTournament(payload);
      const syncMsg = res?.meta?.sync?.message;
      successMsg = syncMsg
        ? `Đã tạo lịch giải "${payload.name}". ${syncMsg}`
        : `Đã lên lịch giải đấu "${payload.name}".`;
    }

    dataStore.invalidateAll();
    await dataStore.ensureTournaments(activeSeasonId.value, { force: true });

    const savedDateKey = toVnDateKey(payload.start_date);
    if (savedDateKey) {
      handleSelectDate(savedDateKey);
    }

    modalOpen.value = false;
    editingTournament.value = null;
    showToast('success', successMsg);
  } catch (err) {
    modalError.value = extractApiError(err);
  } finally {
    savingModal.value = false;
  }
}

function requestDelete(tournament: Tournament) {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;
  moveModeTournament.value = null;
  deleteTarget.value = tournament;
}

function closeDeleteModal() {
  if (deleting.value) return;
  deleteTarget.value = null;
}

async function confirmUnschedule() {
  if (!auth.isAdmin || !deleteTarget.value) return;
  if (movingTournamentId.value || savingModal.value || deleting.value) return;
  const target = deleteTarget.value;
  const targetDateKey = toVnDateKey(target.start_date);
  deleting.value = true;
  try {
    await api.updateTournament(target.documentId, { start_date: null });
    dataStore.invalidateAll();
    await dataStore.ensureTournaments(activeSeasonId.value, { force: true });
    deleteTarget.value = null;
    showToast(
      'success',
      targetDateKey
        ? `Đã gỡ giải "${target.name}" khỏi ngày ${formatVnDayMonth(targetDateKey)}.`
        : `Đã gỡ giải "${target.name}" khỏi lịch.`
    );
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    deleting.value = false;
  }
}

async function confirmDelete() {
  if (!auth.isAdmin || !deleteTarget.value) return;
  if (movingTournamentId.value || savingModal.value || deleting.value) return;
  const target = deleteTarget.value;
  deleting.value = true;
  try {
    await api.deleteTournament(target.documentId);
    dataStore.invalidateAll();
    await dataStore.ensureTournaments(activeSeasonId.value, { force: true });
    deleteTarget.value = null;
    showToast('success', `Đã xóa giải "${target.name}".`);
  } catch (err) {
    showToast('error', extractApiError(err));
  } finally {
    deleting.value = false;
  }
}

function startMoveMode(tournament: Tournament) {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;
  if (moveModeTournament.value?.documentId === tournament.documentId) {
    moveModeTournament.value = null;
    return;
  }
  moveModeTournament.value = tournament;
  if (import.meta.client && window.innerWidth < 1024) {
    document
      .getElementById('calendar-grid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function cancelMoveMode() {
  moveModeTournament.value = null;
}

async function handleMoveTournament(payload: {
  tournament: Tournament;
  targetDateKey: string;
}) {
  if (!auth.isAdmin) return;
  if (isMutatingCalendar.value) return;

  const { tournament, targetDateKey } = payload;
  if (!tournament?.documentId) return;

  if (isSameVnDate(tournament.start_date, targetDateKey)) {
    moveModeTournament.value = null;
    return;
  }

  const nextStartDate = computeMovedTournamentStartDate(
    tournament.start_date,
    targetDateKey
  );
  if (!nextStartDate) {
    moveModeTournament.value = null;
    showToast('error', 'Ngày đích không hợp lệ.');
    return;
  }

  const originSeasonId = activeSeasonId.value;
  const prevStartDate = tournament.start_date ?? null;
  const prevSelectedDateKey = selectedDateKey.value;
  const prevYear = currentYear.value;
  const prevMonth = currentMonth.value;

  movingTournamentId.value = tournament.documentId;
  moveModeTournament.value = null;

  dataStore.patchCachedTournamentStartDate(tournament.documentId, nextStartDate);
  handleSelectDate(targetDateKey);

  try {
    try {
      await api.updateTournament(tournament.documentId, {
        start_date: nextStartDate,
      });
    } catch (err) {
      dataStore.patchCachedTournamentStartDate(tournament.documentId, prevStartDate);
      if (activeSeasonId.value === originSeasonId) {
        selectedDateKey.value = prevSelectedDateKey;
        currentYear.value = prevYear;
        currentMonth.value = prevMonth;
      }
      showToast('error', extractApiError(err));
      return;
    }

    dataStore.markAllStale();
    showToast(
      'success',
      `Đã chuyển giải "${tournament.name}" sang ngày ${formatVnDayMonth(targetDateKey)}.`
    );

    try {
      await dataStore.ensureTournaments(originSeasonId, { force: true });
    } catch {
      // Keep optimistic state; background SWR checkForUpdates will reconcile
    }
  } finally {
    movingTournamentId.value = null;
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (
    modalOpen.value ||
    deleteTarget.value ||
    importModalOpen.value ||
    exportModalOpen.value
  ) {
    return;
  }
  if (moveModeTournament.value) {
    cancelMoveMode();
  }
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
  () => [seasonsStore.loaded, seasonsStore.selectedSeasonId] as const,
  ([loaded, seasonId]) => {
    if (!loaded) return;
    if (lastAppliedSeasonKey === null) {
      lastAppliedSeasonKey = seasonId;
      if (!hasUserNavigated.value) {
        applySeasonCalendarView();
      }
      return;
    }
    if (seasonId !== lastAppliedSeasonKey) {
      lastAppliedSeasonKey = seasonId;
      hasUserNavigated.value = false;
      applySeasonCalendarView();
    }
  },
  { immediate: true }
);

watch(
  () => seasonsStore.selectedSeasonId,
  (nextId, prevId) => {
    dataStore.activeRouteContext = {
      kind: 'calendar',
      seasonId: nextId || undefined,
    };
    if (nextId !== prevId) {
      cancelMoveMode();
      loadTournaments(false);
    }
  }
);

onMounted(async () => {
  todayKey.value = getVnTodayDateKey();
  if (import.meta.client) {
    window.addEventListener('keydown', handleKeyDown);
  }
  dataStore.activeRouteContext = {
    kind: 'calendar',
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

onBeforeUnmount(() => {
  clearToast();
  cancelMoveMode();
  if (import.meta.client) {
    window.removeEventListener('keydown', handleKeyDown);
  }
  if (dataStore.activeRouteContext.kind === 'calendar') {
    dataStore.activeRouteContext = { kind: 'other' };
  }
});
</script>
