<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="modalTitleId"
        @click.self="handleClose"
      >
        <div
          class="modal-panel relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
            <div class="min-w-0 flex-1">
              <div class="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                {{ isEdit ? 'Chỉnh sửa lịch giải' : 'Lên lịch giải đấu mới' }}
              </div>
              <h2
                :id="modalTitleId"
                class="mt-0.5 break-words font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-2xl"
              >
                {{ isEdit ? 'Cập nhật giải đấu' : 'Thêm giải mới' }}
              </h2>
            </div>

            <button
              type="button"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated/60 text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-50"
              :disabled="saving"
              aria-label="Đóng"
              @click="handleClose"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <!-- Form -->
          <form class="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4" @submit.prevent="handleSubmit">
            <!-- Error banner -->
            <div
              v-if="displayError"
              class="flex items-start gap-2 rounded-lg border border-loss/35 bg-loss/10 px-3 py-2.5 text-xs text-loss"
              role="alert"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ displayError }}</span>
            </div>

            <!-- Name -->
            <div>
              <label for="schedule-name" class="mahado-label">Tên giải đấu *</label>
              <input
                id="schedule-name"
                v-model="form.name"
                type="text"
                required
                minlength="2"
                placeholder="Ví dụ: Mahado Weekly #12"
                class="mahado-input"
                :disabled="saving"
              />
            </div>

            <!-- Season & Tier -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="min-w-0">
                <label for="schedule-season" class="mahado-label">Mùa giải</label>
                <select
                  id="schedule-season"
                  v-model="form.season"
                  class="mahado-input min-w-0 truncate"
                  :disabled="saving"
                >
                  <option v-if="seasonOptions.length === 0" value="">Chưa có mùa giải</option>
                  <option
                    v-for="s in seasonOptions"
                    :key="s.documentId"
                    :value="s.documentId"
                  >
                    {{ s.name }}{{ s.status === 'active' ? ' (Đang diễn ra)' : s.status === 'upcoming' ? ' (Sắp diễn ra)' : ' (Đã kết thúc)' }}
                  </option>
                </select>
              </div>

              <div class="min-w-0">
                <label for="schedule-tier" class="mahado-label">Ngạch giải</label>
                <select
                  id="schedule-tier"
                  v-model="form.tier"
                  class="mahado-input min-w-0"
                  :disabled="saving"
                >
                  <option
                    v-for="tierOpt in TOURNAMENT_TIERS"
                    :key="tierOpt.value"
                    :value="tierOpt.value"
                  >
                    {{ tierOpt.label }}
                  </option>
                </select>
              </div>
            </div>

            <!-- Required Format Selector (Dynamic Formats) -->
            <div>
              <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span class="mahado-label mb-0">Format giải đấu *</span>
                <button
                  type="button"
                  class="text-xs font-semibold text-accent hover:underline"
                  :disabled="saving"
                  @click="formatManagerOpen = true"
                >
                  + Thêm / Quản lý format
                </button>
              </div>
              <div
                class="grid grid-cols-2 gap-2 sm:grid-cols-3"
                role="radiogroup"
                aria-label="Chọn format giải đấu"
              >
                <button
                  v-for="fmt in formatsStore.activeFormats"
                  :key="fmt.slug"
                  type="button"
                  role="radio"
                  :aria-checked="form.format === fmt.slug"
                  :aria-label="fmt.name"
                  :title="fmt.name"
                  :disabled="saving"
                  class="flex h-11 items-center justify-center rounded-lg border px-3 transition-colors duration-100"
                  :class="
                    form.format === fmt.slug
                      ? formatsStore.getFormatPalette(fmt.slug).activeTabClass
                      : 'border-line bg-base/60 opacity-70 hover:border-line-strong hover:opacity-100'
                  "
                  @click="form.format = fmt.slug"
                >
                  <FormatIcon :format="fmt.slug" size="lg" />
                </button>
              </div>
            </div>

            <!-- Date & Time (UTC+7) -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label for="schedule-date" class="mahado-label">Ngày diễn ra (UTC+7) *</label>
                <input
                  id="schedule-date"
                  v-model="form.dateKey"
                  type="date"
                  required
                  class="mahado-input tabular-nums"
                  :disabled="saving"
                />
              </div>

              <div>
                <label for="schedule-time" class="mahado-label">Giờ bắt đầu (UTC+7) *</label>
                <input
                  id="schedule-time"
                  v-model="form.timeStr"
                  type="time"
                  required
                  class="mahado-input tabular-nums"
                  :disabled="saving"
                />
              </div>
            </div>

            <!-- Rounds & Status -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label for="schedule-rounds" class="mahado-label">Số round dự kiến (tùy chọn)</label>
                <input
                  id="schedule-rounds"
                  v-model="form.total_rounds"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Tùy số người (để trống)"
                  class="mahado-input tabular-nums"
                  :disabled="saving"
                />
              </div>

              <div>
                <label for="schedule-status" class="mahado-label">Trạng thái</label>
                <select
                  id="schedule-status"
                  v-model="form.status"
                  class="mahado-input"
                  :disabled="saving"
                >
                  <option value="upcoming">Sắp diễn ra</option>
                  <option value="ongoing">Đang diễn ra</option>
                  <option value="completed">Đã kết thúc</option>
                </select>
              </div>
            </div>

            <!-- Challonge URL -->
            <div>
              <label for="schedule-challonge" class="mahado-label">Link Challonge (tùy chọn)</label>
              <input
                id="schedule-challonge"
                v-model="form.challonge_url"
                type="text"
                placeholder="https://challonge.com/mahado_weekly_12"
                class="mahado-input"
                :disabled="saving"
              />
              <div class="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                <span class="min-w-0 break-words">
                  <template v-if="extractedSlug">
                    Slug tự tách:
                    <code class="break-all rounded bg-elevated px-1.5 py-0.5 font-mono text-accent">
                      {{ extractedSlug }}
                    </code>
                  </template>
                  <template v-else>
                    Tự động đồng bộ kết quả từ Challonge nếu có link hợp lệ.
                  </template>
                </span>
              </div>
            </div>

            <!-- Flexible participant notice -->
            <p class="rounded-lg border border-line bg-base/60 px-3 py-2 text-[11px] leading-relaxed text-muted">
              Không cần nhập trước số lượng người chơi — hệ thống tự cập nhật số người tham gia thực tế khi có dữ liệu trận đấu.
            </p>

            <!-- Footer buttons -->
            <div class="flex flex-col-reverse gap-2 border-t border-line pt-3.5 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                class="mahado-btn-secondary w-full sm:w-auto"
                :disabled="saving"
                @click="handleClose"
              >
                Hủy
              </button>

              <button
                type="submit"
                class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-950 sm:w-auto"
                :disabled="saving"
              >
                <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
                <Save v-else class="h-4 w-4" />
                <span>{{ saving ? 'Đang lưu...' : 'Lưu lịch giải' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>

    <FormatManagerModal
      :open="formatManagerOpen"
      @close="formatManagerOpen = false"
      @saved="handleFormatSaved"
    />
  </Teleport>
</template>

<script lang="ts">
import type { ScoringRule, TournamentFormat, TournamentStatus, TournamentTier } from '~/types';

export interface TournamentScheduleSubmitPayload {
  name: string;
  season: string | null;
  tier: TournamentTier;
  format: TournamentFormat;
  start_date: string;
  status: TournamentStatus;
  total_rounds: number;
  challonge_url: string | null;
  challonge_slug: string | null;
  scoring_rule?: ScoringRule;
}
</script>

<script setup lang="ts">
import { AlertCircle, Loader2, Save, X } from 'lucide-vue-next';
import { useFormatsStore } from '~/stores/formats';
import type { Season, Tournament, TournamentFormatItem } from '~/types';
import {
  fromVnDateAndTime,
  getVnTodayDateKey,
  toVnDateKey,
  toVnTimeString,
} from '~/utils/calendar';
import {
  DEFAULT_SCORING_RULE,
  extractChallongeSlug,
  normalizeTier,
  normalizeTournamentFormat,
  TOURNAMENT_TIERS,
} from '~/utils/format';

const formatsStore = useFormatsStore();
const formatManagerOpen = ref(false);

const props = defineProps<{
  open: boolean;
  tournament: Tournament | null;
  defaultDateKey: string;
  seasons: Season[];
  defaultSeasonId: string;
  saving?: boolean;
  errorMessage?: string;
}>();

const emit = defineEmits<{
  close: [];
  submit: [payload: TournamentScheduleSubmitPayload];
}>();

const modalTitleId = 'tournament-schedule-modal-title';

const form = reactive<{
  name: string;
  season: string;
  tier: TournamentTier;
  format: TournamentFormat;
  dateKey: string;
  timeStr: string;
  total_rounds: number | string;
  status: TournamentStatus;
  challonge_url: string;
}>({
  name: '',
  season: '',
  tier: 'weekly',
  format: 'edison',
  dateKey: '',
  timeStr: '20:00',
  total_rounds: '',
  status: 'upcoming',
  challonge_url: '',
});

const localError = ref('');

const isEdit = computed(() => Boolean(props.tournament));
const displayError = computed(() => localError.value || props.errorMessage || '');
const extractedSlug = computed(() => extractChallongeSlug(form.challonge_url));

const seasonOptions = computed(() => {
  const list = [...props.seasons];
  const editSeason = props.tournament?.season;
  if (
    editSeason &&
    editSeason.documentId &&
    !list.some((s) => s.documentId === editSeason.documentId)
  ) {
    list.push(editSeason);
  }
  return list;
});

function resolveDefaultSeasonId(): string {
  if (props.defaultSeasonId) {
    return props.defaultSeasonId;
  }
  const active = seasonOptions.value.find((s) => s.status === 'active');
  return active?.documentId || seasonOptions.value[0]?.documentId || '';
}

function resetForm() {
  localError.value = '';
  const fallbackDate = props.defaultDateKey || getVnTodayDateKey();

  if (props.tournament) {
    const t = props.tournament;
    form.name = t.name || '';
    form.season = t.season?.documentId || resolveDefaultSeasonId();
    form.tier = normalizeTier(t.tier);
    form.format = normalizeTournamentFormat(t.format);
    form.dateKey = toVnDateKey(t.start_date) || fallbackDate;
    form.timeStr = toVnTimeString(t.start_date) || '20:00';
    const existingRounds = Math.max(0, Math.floor(Number(t.total_rounds) || 0));
    form.total_rounds = existingRounds > 0 ? existingRounds : '';
    form.status = t.status || 'upcoming';
    form.challonge_url = t.challonge_url || '';
  } else {
    form.name = '';
    form.season = resolveDefaultSeasonId();
    form.tier = 'weekly';
    form.format = 'edison';
    form.dateKey = fallbackDate;
    form.timeStr = '20:00';
    form.total_rounds = '';
    form.status = 'upcoming';
    form.challonge_url = '';
  }
}

watch(
  () => [props.open, props.tournament, props.defaultDateKey, props.defaultSeasonId] as const,
  ([isOpen]) => {
    if (isOpen) {
      resetForm();
    }
  },
  { immediate: true }
);

function handleClose() {
  if (props.saving) return;
  emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open && !props.saving) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown);
  }
});

function handleFormatSaved(item: TournamentFormatItem) {
  if (item?.slug) {
    form.format = item.slug;
  }
}

function handleSubmit() {
  localError.value = '';
  const trimmedName = form.name.trim();
  if (trimmedName.length < 2) {
    localError.value = 'Tên giải đấu phải có ít nhất 2 ký tự.';
    return;
  }

  const startDateIso = fromVnDateAndTime(form.dateKey, form.timeStr);
  if (!startDateIso) {
    localError.value = 'Ngày hoặc giờ diễn ra không hợp lệ.';
    return;
  }

  const rawRounds = form.total_rounds === '' || form.total_rounds == null ? 0 : Number(form.total_rounds);
  const normalizedRounds = Number.isFinite(rawRounds) ? Math.max(0, Math.floor(rawRounds)) : 0;
  const trimmedChallongeUrl = form.challonge_url.trim();
  const challongeUrl = trimmedChallongeUrl ? trimmedChallongeUrl : null;
  const challongeSlug = challongeUrl ? extractChallongeSlug(challongeUrl) || null : null;

  const payload: TournamentScheduleSubmitPayload = {
    name: trimmedName,
    season: form.season || null,
    tier: form.tier,
    format: form.format,
    start_date: startDateIso,
    status: form.status,
    total_rounds: normalizedRounds,
    challonge_url: challongeUrl,
    challonge_slug: challongeSlug,
  };

  if (!props.tournament) {
    payload.scoring_rule = { ...DEFAULT_SCORING_RULE };
  }

  emit('submit', payload);
}
</script>
