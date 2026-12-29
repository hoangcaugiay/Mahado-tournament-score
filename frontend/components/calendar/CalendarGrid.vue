<template>
  <div
    id="calendar-grid"
    class="min-w-0 rounded-xl border border-line bg-surface p-2 sm:p-3.5 md:p-4"
  >
    <!-- Admin Tap-to-Move Banner -->
    <div
      v-if="isAdmin && moveTargetTournament"
      class="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-2 text-xs"
      role="status"
      aria-live="polite"
    >
      <div class="flex min-w-0 flex-1 items-center gap-1.5 text-ink">
        <span class="shrink-0 font-semibold text-accent">Chuyển ngày:</span>
        <span class="min-w-0 truncate font-semibold">{{ moveTargetTournament.name }}</span>
        <span class="hidden shrink-0 text-ink-soft sm:inline">— Chọn ngày đích trên lịch</span>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-md border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:pointer-events-none disabled:opacity-50"
        :disabled="Boolean(movingTournamentId || actionsDisabled)"
        @click="emit('cancel-move-mode')"
      >
        Hủy
      </button>
    </div>

    <!-- Weekday Header: Monday-first (T2 -> CN) -->
    <div class="mb-1.5 grid grid-cols-7 gap-1 sm:mb-2 sm:gap-1.5">
      <div
        v-for="label in WEEKDAY_LABELS"
        :key="label"
        class="py-1 text-center font-display text-[11px] font-bold uppercase tracking-wider md:rounded-md md:bg-base/75 md:py-1.5 md:text-xs"
        :class="
          label === 'CN'
            ? 'text-rose-600 dark:text-rose-400 md:text-accent/80 md:dark:text-accent/80'
            : 'text-muted'
        "
      >
        {{ label }}
      </div>
    </div>

    <!-- Month Day Grid -->
    <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
      <div
        v-for="(cell, idx) in cells"
        :key="cell.dateKey"
        role="button"
        tabindex="0"
        :aria-label="`Ngày ${cell.dateKey}`"
        :aria-pressed="cell.dateKey === selectedDateKey"
        class="group relative flex min-h-[56px] min-w-0 cursor-pointer flex-col items-center justify-start rounded-lg border px-0.5 pt-1.5 pb-1 text-left transition-colors duration-100 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-h-[60px] md:min-h-[114px] md:items-stretch md:justify-between md:rounded-lg md:p-2 md:active:scale-100"
        :class="cellClasses(cell)"
        @click="handleCellClick(cell.dateKey)"
        @keydown.enter.prevent="handleCellClick(cell.dateKey)"
        @keydown.space.prevent="handleCellClick(cell.dateKey)"
        @dragenter="handleCellDragEnter(cell.dateKey, $event)"
        @dragover="handleCellDragOver(cell.dateKey, $event)"
        @dragleave="handleCellDragLeave(cell.dateKey, $event)"
        @drop="handleCellDrop(cell.dateKey, $event)"
      >
        <!-- Top row: Day number + Today / Completed / Admin Quick-Add -->
        <div class="flex w-full items-center justify-center gap-1 md:justify-between">
          <span
            class="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-md px-1 text-xs leading-none tabular-nums transition-colors sm:h-6 sm:min-w-[24px] sm:text-[13px] md:inline md:h-auto md:min-w-0 md:w-auto md:rounded-none md:bg-transparent md:p-0 md:text-sm md:ring-0"
            :class="dayBadgeClasses(cell, idx % 7 === 6)"
          >
            {{ cell.dayNumber }}
          </span>

          <div class="hidden items-center gap-1 md:flex">
            <CheckCircle2
              v-if="isCompletedOnlyDay(cell.dateKey)"
              class="h-3.5 w-3.5 shrink-0 text-muted"
              title="Tất cả giải trong ngày đã kết thúc"
            />
            <span
              v-if="cell.isToday"
              class="rounded-full border border-accent/40 bg-accent/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-accent"
            >
              Hôm nay
            </span>
            <button
              v-if="isAdmin"
              type="button"
              :disabled="Boolean(movingTournamentId || actionsDisabled)"
              class="inline-flex h-5 w-5 items-center justify-center rounded border border-accent/40 bg-surface/90 text-accent shadow-sm transition-opacity duration-150 hover:bg-accent hover:text-white focus:opacity-100 disabled:pointer-events-none disabled:opacity-30 dark:hover:text-zinc-950"
              :class="
                cell.dateKey === selectedDateKey
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100'
              "
              :aria-label="`Thêm giải vào ngày ${cell.dateKey}`"
              title="Lên lịch giải mới vào ngày này"
              @click.stop="emit('add-on-date', cell.dateKey)"
            >
              <Plus class="h-3 w-3" />
            </button>
          </div>
        </div>

        <!-- Mobile (< md): Format Icon Strip -->
        <div
          class="mt-1.5 flex h-4 w-full max-w-full items-center justify-center gap-0.5 overflow-hidden md:hidden"
          :class="{ 'opacity-45': isCompletedOnlyDay(cell.dateKey) }"
        >
          <template v-if="loading && !hasAnyTournaments">
            <span class="h-3 w-5 animate-pulse rounded bg-elevated/80"></span>
          </template>
          <template v-else-if="getSortedDayItems(cell.dateKey).length > 0">
            <template v-if="getSortedDayItems(cell.dateKey).length <= 2">
              <FormatIcon
                v-for="item in getSortedDayItems(cell.dateKey)"
                :key="item.documentId || item.id"
                :format="item.format"
                size="xxs"
              />
            </template>
            <template v-else>
              <FormatIcon
                :format="getSortedDayItems(cell.dateKey)[0].format"
                size="xxs"
              />
              <span class="text-[9px] font-bold leading-none tabular-nums text-muted">
                +{{ getSortedDayItems(cell.dateKey).length - 1 }}
              </span>
            </template>
          </template>
        </div>

        <!-- Desktop (>= md): Tournament event cards (max 2) + overflow counter -->
        <div class="mt-1.5 hidden flex-1 space-y-1.5 md:block">
          <template v-if="loading && !hasAnyTournaments">
            <div class="h-9 w-full animate-pulse rounded-md bg-elevated/70"></div>
          </template>
          <template v-else>
            <div
              v-for="item in visibleItems(cell.dateKey)"
              :key="item.documentId || item.id"
              :draggable="isAdmin && !movingTournamentId && !actionsDisabled"
              class="group/chip rounded-md border border-line bg-surface/95 border-l-[3px] px-2 py-1.5 shadow-sm transition-colors hover:border-line-strong"
              :class="[
                tierChipClass(item.tier),
                isAdmin && !movingTournamentId && !actionsDisabled
                  ? 'cursor-grab active:cursor-grabbing'
                  : '',
                draggedTournament?.documentId === item.documentId
                  ? 'opacity-45 ring-1 ring-accent'
                  : '',
                movingTournamentId === item.documentId ? 'opacity-60' : '',
              ]"
              :title="`${formatChipLabel(item)} · ${formatLabel(item.format)}`"
              @dragstart="handleChipDragStart(item, cell.dateKey, $event)"
              @dragend="handleChipDragEnd"
            >
              <div class="flex items-center justify-between gap-1.5">
                <div class="flex min-w-0 items-center gap-1">
                  <FormatIcon :format="item.format" size="xs" />
                  <span class="text-[10px] font-semibold leading-none tabular-nums text-muted">
                    {{ toVnTimeString(item.start_date) || 'Chưa đặt giờ' }}
                  </span>
                </div>
                <button
                  v-if="isAdmin"
                  type="button"
                  draggable="false"
                  :disabled="Boolean(movingTournamentId || actionsDisabled)"
                  class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded text-muted opacity-0 transition-opacity hover:bg-loss/15 hover:text-loss focus:opacity-100 group-hover/chip:opacity-100 disabled:pointer-events-none disabled:opacity-30"
                  :aria-label="`Xóa giải ${item.name} khỏi ngày ${cell.dateKey}`"
                  title="Xóa hoặc gỡ giải khỏi ngày"
                  @mousedown.stop
                  @click.stop="emit('delete-tournament', item)"
                  @keydown.enter.stop
                  @keydown.space.stop
                >
                  <X class="h-3 w-3" />
                </button>
              </div>
              <div class="mt-1 line-clamp-2 break-words text-[11px] font-semibold leading-snug text-ink">
                {{ item.name }}
              </div>
            </div>

            <div
              v-if="extraCount(cell.dateKey) > 0"
              class="px-0.5 text-[10px] font-semibold tabular-nums text-muted"
            >
              +{{ extraCount(cell.dateKey) }} giải khác
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CheckCircle2, Plus, X } from 'lucide-vue-next';
import type { Tournament } from '~/types';
import {
  buildCalendarGridDays,
  toVnDateKey,
  toVnTimeString,
  type CalendarDayCell,
} from '~/utils/calendar';
import {
  formatLabel,
  normalizeTier,
} from '~/utils/format';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const DRAG_MIME = 'application/x-mahado-tournament';

const props = defineProps<{
  year: number;
  month: number;
  selectedDateKey: string;
  todayKey: string;
  tournamentsByDate: Record<string, Tournament[]>;
  isAdmin: boolean;
  loading?: boolean;
  movingTournamentId?: string | null;
  actionsDisabled?: boolean;
  moveTargetTournament?: Tournament | null;
}>();

const emit = defineEmits<{
  'select-date': [dateKey: string];
  'add-on-date': [dateKey: string];
  'move-tournament': [payload: { tournament: Tournament; targetDateKey: string }];
  'delete-tournament': [tournament: Tournament];
  'cancel-move-mode': [];
}>();

const draggedTournament = ref<{ documentId: string; sourceDateKey: string } | null>(null);
const dragOverDateKey = ref<string | null>(null);

const canInteract = computed(
  () => props.isAdmin && !props.movingTournamentId && !props.actionsDisabled
);

const cells = computed(() =>
  buildCalendarGridDays(props.year, props.month, props.todayKey)
);

const hasAnyTournaments = computed(
  () => Object.keys(props.tournamentsByDate || {}).length > 0
);

function hasTournamentDragPayload(event: DragEvent): boolean {
  if (draggedTournament.value) return true;
  const types = event.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(DRAG_MIME);
}

function isDropTargetCell(dateKey: string): boolean {
  if (!canInteract.value || dragOverDateKey.value !== dateKey) return false;
  if (draggedTournament.value && draggedTournament.value.sourceDateKey === dateKey) {
    return false;
  }
  return true;
}

function findTournamentByDocumentId(documentId: string): Tournament | null {
  for (const list of Object.values(props.tournamentsByDate || {})) {
    const found = list.find((t) => t.documentId === documentId);
    if (found) return found;
  }
  return null;
}

function handleCellClick(dateKey: string) {
  if (props.isAdmin && props.moveTargetTournament) {
    if (props.movingTournamentId || props.actionsDisabled) return;
    const currentSourceKey = toVnDateKey(props.moveTargetTournament.start_date);
    if (currentSourceKey === dateKey) {
      emit('cancel-move-mode');
      return;
    }
    emit('move-tournament', {
      tournament: props.moveTargetTournament,
      targetDateKey: dateKey,
    });
    return;
  }
  emit('select-date', dateKey);
}

function handleChipDragStart(item: Tournament, sourceDateKey: string, event: DragEvent) {
  if (!canInteract.value) {
    event.preventDefault();
    return;
  }
  draggedTournament.value = {
    documentId: item.documentId,
    sourceDateKey,
  };
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      DRAG_MIME,
      JSON.stringify({
        documentId: item.documentId,
        sourceDateKey,
      })
    );
    event.dataTransfer.setData('text/plain', item.documentId);
  }
}

function handleChipDragEnd() {
  draggedTournament.value = null;
  dragOverDateKey.value = null;
}

function handleCellDragEnter(dateKey: string, event: DragEvent) {
  if (!canInteract.value || !hasTournamentDragPayload(event)) return;
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  dragOverDateKey.value = dateKey;
}

function handleCellDragOver(dateKey: string, event: DragEvent) {
  if (!canInteract.value || !hasTournamentDragPayload(event)) return;
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
  if (dragOverDateKey.value !== dateKey) {
    dragOverDateKey.value = dateKey;
  }
}

function handleCellDragLeave(dateKey: string, event: DragEvent) {
  const currentTarget = event.currentTarget as HTMLElement | null;
  const relatedTarget = event.relatedTarget as Node | null;
  if (currentTarget && relatedTarget && currentTarget.contains(relatedTarget)) {
    return;
  }
  if (dragOverDateKey.value === dateKey) {
    dragOverDateKey.value = null;
  }
}

function handleCellDrop(targetDateKey: string, event: DragEvent) {
  event.preventDefault();
  const activeDrag = draggedTournament.value;
  dragOverDateKey.value = null;
  draggedTournament.value = null;

  if (!canInteract.value) return;

  let documentId = '';
  let sourceDateKey = '';

  const rawJson = event.dataTransfer?.getData(DRAG_MIME);
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        documentId?: string;
        sourceDateKey?: string;
      };
      if (parsed.documentId) documentId = parsed.documentId;
      if (parsed.sourceDateKey) sourceDateKey = parsed.sourceDateKey;
    } catch {
      // Ignore malformed payload and fall back
    }
  }

  if (!documentId && activeDrag) {
    documentId = activeDrag.documentId;
    sourceDateKey = activeDrag.sourceDateKey;
  }

  if (!documentId) {
    const plainId = event.dataTransfer?.getData('text/plain')?.trim() || '';
    if (plainId) {
      documentId = plainId;
    }
  }

  if (!documentId) return;

  const foundTournament = findTournamentByDocumentId(documentId);
  if (!foundTournament) return;

  const resolvedSourceDateKey = sourceDateKey || toVnDateKey(foundTournament.start_date);
  if (resolvedSourceDateKey === targetDateKey) {
    return;
  }

  emit('move-tournament', {
    tournament: foundTournament,
    targetDateKey,
  });
}

function getSortedDayItems(dateKey: string): Tournament[] {
  const list = props.tournamentsByDate[dateKey];
  if (!list || list.length === 0) return [];
  if (list.length === 1) return list;
  return [...list].sort((a, b) => {
    const timeA = a.start_date ? Date.parse(a.start_date) : Number.MAX_SAFE_INTEGER;
    const timeB = b.start_date ? Date.parse(b.start_date) : Number.MAX_SAFE_INTEGER;
    if (timeA !== timeB) return timeA - timeB;
    return (a.name || '').localeCompare(b.name || '');
  });
}

function visibleItems(dateKey: string): Tournament[] {
  return getSortedDayItems(dateKey).slice(0, 2);
}

function extraCount(dateKey: string): number {
  const len = props.tournamentsByDate[dateKey]?.length ?? 0;
  return len > 2 ? len - 2 : 0;
}

function isCompletedOnlyDay(dateKey: string): boolean {
  const list = props.tournamentsByDate[dateKey];
  if (!list || list.length === 0) return false;
  return list.every((t) => t.status === 'completed');
}

function formatChipLabel(tournament: Tournament): string {
  const time = toVnTimeString(tournament.start_date);
  return time ? `${time} · ${tournament.name}` : tournament.name;
}

function tierChipClass(tier?: string | null): string {
  switch (normalizeTier(tier)) {
    case 'monthly':
      return 'border-l-purple-500';
    case 'major':
      return 'border-l-yellow-500';
    case 'fun':
      return 'border-l-orange-500';
    case 'weekly':
    default:
      return 'border-l-accent';
  }
}

function dayBadgeClasses(cell: CalendarDayCell, isSunday: boolean): string {
  const isSelected = cell.dateKey === props.selectedDateKey;
  if (cell.isToday) {
    return 'bg-accent text-white font-bold dark:text-zinc-950 md:bg-transparent md:text-accent md:dark:text-accent';
  }
  if (isSelected) {
    return isSunday
      ? 'font-bold text-rose-600 dark:text-rose-400 md:text-accent md:dark:text-accent'
      : 'font-bold text-accent';
  }
  if (!cell.isCurrentMonth) {
    return isSunday
      ? 'font-medium text-rose-600 dark:text-rose-400 md:text-muted md:dark:text-muted'
      : 'font-medium text-muted';
  }
  const hasTournaments = (props.tournamentsByDate[cell.dateKey]?.length ?? 0) > 0;
  if (isSunday) {
    return hasTournaments
      ? 'font-semibold text-rose-600 dark:text-rose-400 md:text-ink md:dark:text-ink'
      : 'font-medium text-rose-600 dark:text-rose-400 md:text-ink md:dark:text-ink';
  }
  return hasTournaments ? 'font-semibold text-ink' : 'font-medium text-ink';
}

function cellClasses(cell: CalendarDayCell): string {
  if (isDropTargetCell(cell.dateKey)) {
    return 'border-dashed border-accent bg-accent/20 ring-2 ring-accent/60';
  }
  const isSelected = cell.dateKey === props.selectedDateKey;
  if (isSelected) {
    return cell.isCurrentMonth
      ? 'border-accent bg-accent/10 md:border-accent md:bg-accent/10 md:ring-1 md:ring-accent/40'
      : 'border-accent bg-accent/10 opacity-85 md:border-accent md:bg-accent/10 md:ring-1 md:ring-accent/40 md:opacity-75';
  }
  if (!cell.isCurrentMonth) {
    return cell.isToday
      ? 'border-transparent bg-elevated/35 opacity-100 hover:bg-elevated/55 md:border-line md:bg-base/45 md:opacity-40 md:hover:opacity-70 md:hover:border-line-strong'
      : 'border-transparent bg-elevated/25 opacity-40 hover:opacity-70 md:border-line md:bg-base/45 md:hover:border-line-strong';
  }
  const hasTournaments = (props.tournamentsByDate[cell.dateKey]?.length ?? 0) > 0;
  return hasTournaments
    ? 'border-transparent bg-accent/[0.08] hover:bg-accent/15 md:border-line md:bg-base/40 md:hover:border-line-strong md:hover:bg-elevated/45'
    : 'border-transparent bg-elevated/40 hover:bg-elevated/65 md:border-line md:bg-base/40 md:hover:border-line-strong md:hover:bg-elevated/45';
}
</script>
