<template>
  <aside
    class="flex h-fit min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-3 sm:gap-4 sm:p-5"
    aria-label="Chi tiết ngày"
  >
    <!-- Header -->
    <div class="border-b border-line pb-3 sm:pb-3.5">
      <!-- Mobile (< md): Native phone calendar day header -->
      <div class="md:hidden">
        <div class="flex items-baseline gap-2.5">
          <span class="text-2xl font-bold leading-none tracking-tight tabular-nums text-ink">
            {{ mobileDateParts.day }}
          </span>
          <span
            v-if="mobileDateParts.weekday"
            class="font-display text-sm font-bold uppercase tracking-wider text-ink-soft"
          >
            {{ mobileDateParts.weekday }}
          </span>
        </div>
        <p class="mt-1 text-[11px] tabular-nums text-muted">
          <template v-if="mobileDateParts.monthYear">{{ mobileDateParts.monthYear }} · </template>{{ summaryText }}
        </p>
      </div>

      <!-- Desktop (>= md): Full day header -->
      <div class="hidden md:block">
        <div class="font-display text-xs font-bold uppercase tracking-[0.14em] text-muted">
          CHI TIẾT NGÀY
        </div>
        <h2 class="mt-1 break-words text-lg font-bold tracking-tight tabular-nums text-ink sm:text-xl">
          {{ formatVnFullDate(dateKey) || dateKey }}
        </h2>
        <p class="mt-0.5 text-xs tabular-nums text-muted">
          {{ summaryText }}
        </p>
      </div>
    </div>

    <!-- Tournament cards list -->
    <div v-if="sortedTournaments.length > 0" class="space-y-3">
      <article
        v-for="item in sortedTournaments"
        :key="item.documentId || item.id"
        :draggable="isAdmin && !movingTournamentId && !actionsDisabled"
        class="min-w-0 rounded-xl border border-line-strong/80 bg-base/55 p-3 transition-colors hover:border-accent/45 sm:p-3.5"
        :class="[
          isAdmin && !movingTournamentId && !actionsDisabled
            ? 'md:cursor-grab md:active:cursor-grabbing'
            : '',
          moveTargetId === item.documentId ? 'border-accent ring-1 ring-accent/50' : '',
          movingTournamentId === item.documentId ? 'opacity-60' : '',
        ]"
        @dragstart="handleCardDragStart(item, $event)"
      >
        <!-- Top row: Tier badge + Format badge + Status badge -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span
              class="inline-flex items-center rounded border px-2 py-0.5 font-display text-[11px] font-bold uppercase tracking-wider"
              :class="tierBadgeClass(item.tier)"
            >
              {{ tierLabel(item.tier) }}
            </span>
            <FormatBadge :format="item.format" size="xs" />
          </div>
          <StatusBadge :status="item.status" />
        </div>

        <!-- Title -->
        <h3 class="mt-2.5 break-words text-base font-bold leading-snug text-ink">
          {{ item.name }}
        </h3>

        <!-- Compact meta row -->
        <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-ink-soft">
          <span class="inline-flex items-center gap-1">
            <Clock class="h-3.5 w-3.5 text-muted" />
            {{ toVnTimeString(item.start_date) || 'Chưa đặt giờ' }}
          </span>
          <span class="inline-flex items-center gap-1">
            <Users class="h-3.5 w-3.5 text-muted" />
            {{ playersLabel(item) }}
          </span>
          <span class="inline-flex items-center gap-1">
            <Swords class="h-3.5 w-3.5 text-muted" />
            {{ item.total_rounds > 0 ? `${item.total_rounds} Rounds` : 'Round: Tùy số người' }}
          </span>
        </div>

        <!-- Scoring rule line -->
        <p class="mt-2 text-[11px] leading-relaxed tabular-nums text-muted">
          {{ formatScoringLine(item) }}
        </p>

        <!-- Challonge link -->
        <div v-if="item.challonge_url" class="mt-2.5">
          <a
            :href="item.challonge_url"
            target="_blank"
            rel="noopener noreferrer"
            draggable="false"
            class="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-accent/50 hover:text-accent"
          >
            <ExternalLink class="h-3 w-3 shrink-0 text-accent" />
            <span class="truncate">Challonge ↗</span>
          </a>
        </div>

        <!-- Bottom actions row -->
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
          <NuxtLink
            :to="`/tournaments/${item.documentId}`"
            draggable="false"
            class="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent/60 hover:text-accent"
          >
            <span>Xem chi tiết giải</span>
            <ArrowRight class="h-3.5 w-3.5" />
          </NuxtLink>

          <div v-if="isAdmin" class="flex items-center gap-1.5">
            <button
              type="button"
              :disabled="Boolean(movingTournamentId || actionsDisabled)"
              class="mahado-action-icon h-8 w-8 sm:h-auto sm:w-auto disabled:pointer-events-none disabled:opacity-40"
              :class="
                moveTargetId === item.documentId
                  ? 'border-accent bg-accent/15 text-accent'
                  : ''
              "
              :aria-pressed="moveTargetId === item.documentId"
              aria-label="Chuyển ngày giải đấu"
              title="Chuyển giải sang ngày khác"
              @click="emit('start-move', item)"
            >
              <ArrowRightLeft class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              :disabled="Boolean(movingTournamentId || actionsDisabled)"
              class="mahado-action-icon h-8 w-8 sm:h-auto sm:w-auto disabled:pointer-events-none disabled:opacity-40"
              aria-label="Sửa lịch giải đấu"
              title="Sửa lịch giải đấu"
              @click="emit('edit', item)"
            >
              <Pencil class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              :disabled="Boolean(movingTournamentId || actionsDisabled)"
              class="mahado-action-icon-danger h-8 w-8 sm:h-auto sm:w-auto disabled:pointer-events-none disabled:opacity-40"
              aria-label="Xóa giải đấu"
              title="Xóa giải đấu"
              @click="emit('delete', item)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Empty day state -->
    <div
      v-else
      class="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-base/40 px-4 py-5 text-center sm:py-8"
    >
      <CalendarX2 class="h-7 w-7 text-muted/60" />
      <p class="mt-2 text-sm font-medium text-ink-soft">Chưa có giải đấu nào trong ngày này</p>
      <p class="mt-0.5 text-xs text-muted">
        Chọn ngày khác trên lịch để xem giải đấu đã lên lịch.
      </p>
    </div>

    <!-- Admin-only dashed create CTA -->
    <button
      v-if="isAdmin"
      type="button"
      class="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-base/30 px-3 py-2.5 text-center text-xs font-semibold leading-snug whitespace-normal tabular-nums text-ink-soft transition-colors hover:border-accent hover:bg-accent/10 hover:text-accent"
      @click="emit('create-on-date', dateKey)"
    >
      <Plus class="h-4 w-4 shrink-0" />
      <span>Lên lịch giải mới vào {{ formatVnDayMonth(dateKey) || dateKey }}</span>
    </button>
  </aside>
</template>

<script setup lang="ts">
import {
  ArrowRight,
  ArrowRightLeft,
  CalendarX2,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Swords,
  Trash2,
  Users,
} from 'lucide-vue-next';
import type { Tournament } from '~/types';
import {
  formatVnDayMonth,
  formatVnFullDate,
  toVnTimeString,
} from '~/utils/calendar';
import {
  computeTournamentSummary,
  DEFAULT_SCORING_RULE,
  formatPoints,
  normalizeTier,
  tierLabel,
} from '~/utils/format';

const DRAG_MIME = 'application/x-mahado-tournament';

const props = defineProps<{
  dateKey: string;
  todayKey: string;
  tournaments: Tournament[];
  isAdmin: boolean;
  movingTournamentId?: string | null;
  actionsDisabled?: boolean;
  moveTargetId?: string | null;
}>();

const emit = defineEmits<{
  'create-on-date': [dateKey: string];
  edit: [tournament: Tournament];
  delete: [tournament: Tournament];
  'start-move': [tournament: Tournament];
}>();

const canInteract = computed(
  () => props.isAdmin && !props.movingTournamentId && !props.actionsDisabled
);

function handleCardDragStart(item: Tournament, event: DragEvent) {
  if (!canInteract.value) {
    event.preventDefault();
    return;
  }
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(
      DRAG_MIME,
      JSON.stringify({
        documentId: item.documentId,
        sourceDateKey: props.dateKey,
      })
    );
    event.dataTransfer.setData('text/plain', item.documentId);
  }
}

const isToday = computed(() => Boolean(props.dateKey && props.dateKey === props.todayKey));

const mobileDateParts = computed(() => {
  const trimmed = (props.dateKey || '').trim();
  const full = formatVnFullDate(trimmed);
  const commaIdx = full.indexOf(',');
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match || commaIdx < 0) {
    return {
      day: props.dateKey || '',
      weekday: '',
      monthYear: '',
    };
  }
  const weekday = full.slice(0, commaIdx).trim();
  return {
    day: String(Number(match[3])),
    weekday,
    monthYear: `Tháng ${match[2]}/${match[1]}`,
  };
});

const sortedTournaments = computed(() =>
  [...props.tournaments].sort((a, b) => {
    const timeA = a.start_date ? Date.parse(a.start_date) : Number.MAX_SAFE_INTEGER;
    const timeB = b.start_date ? Date.parse(b.start_date) : Number.MAX_SAFE_INTEGER;
    if (timeA !== timeB) return timeA - timeB;
    return (a.name || '').localeCompare(b.name || '');
  })
);

const summaryText = computed(() => {
  const count = sortedTournaments.value.length;
  const todaySuffix = isToday.value ? ' · Hôm nay' : '';
  if (count === 0) return `Không có giải đấu${todaySuffix}`;

  const allUpcoming = sortedTournaments.value.every((t) => t.status === 'upcoming');
  const allOngoing = sortedTournaments.value.every((t) => t.status === 'ongoing');
  const allCompleted = sortedTournaments.value.every((t) => t.status === 'completed');

  if (allUpcoming) return `${count} giải đấu sắp diễn ra${todaySuffix}`;
  if (allOngoing) return `${count} giải đấu đang diễn ra${todaySuffix}`;
  if (allCompleted) return `${count} giải đấu đã kết thúc${todaySuffix}`;
  return `${count} giải đấu${todaySuffix}`;
});

function playersLabel(tournament: Tournament): string {
  const { playersCount } = computeTournamentSummary(tournament);
  return playersCount > 0 ? `${playersCount} Người chơi` : 'Chưa chốt DS';
}

function formatScoringLine(tournament: Tournament): string {
  const rule = tournament.scoring_rule ?? DEFAULT_SCORING_RULE;
  const win = formatPoints(rule.win ?? DEFAULT_SCORING_RULE.win);
  const draw = formatPoints(rule.draw ?? DEFAULT_SCORING_RULE.draw);
  const loss = formatPoints(rule.loss ?? DEFAULT_SCORING_RULE.loss);
  return `Format: Swiss Round · Điểm: Thắng ${win} | Hòa ${draw} | Thua ${loss}`;
}

function tierBadgeClass(tier?: string | null): string {
  switch (normalizeTier(tier)) {
    case 'monthly':
      return 'border-purple-500/35 bg-purple-500/15 text-purple-700 dark:text-purple-300';
    case 'major':
      return 'border-yellow-500/40 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300';
    case 'fun':
      return 'border-orange-500/35 bg-orange-500/15 text-orange-700 dark:text-orange-300';
    case 'weekly':
    default:
      return 'border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300';
  }
}
</script>
