<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-import-title"
        @click.self="handleClose"
      >
        <div
          class="modal-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
            <div class="min-w-0 flex-1">
              <div class="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                Nhập hàng loạt từ CSV / JSON
              </div>
              <h2
                id="schedule-import-title"
                class="mt-0.5 break-words font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-2xl"
              >
                Import Lịch giải đấu
              </h2>
            </div>

            <button
              type="button"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated/60 text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-50"
              :disabled="importing"
              aria-label="Đóng"
              @click="handleClose"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <div class="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
            <div
              v-if="errorMsg"
              class="flex items-start gap-2 rounded-lg border border-loss/40 bg-loss/10 px-3 py-2.5 text-xs font-medium text-loss"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span class="min-w-0 break-words">{{ errorMsg }}</span>
            </div>

            <!-- Options Row -->
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="min-w-0">
                <label for="import-schedule-season" class="mahado-label">Mùa giải nhận lịch *</label>
                <select
                  id="import-schedule-season"
                  v-model="targetSeasonId"
                  class="mahado-input min-w-0 truncate"
                  :disabled="importing"
                >
                  <option value="">Theo mùa trong file (hoặc mùa active)</option>
                  <option v-for="s in seasons" :key="s.documentId" :value="s.documentId">
                    {{ s.name }}
                  </option>
                </select>
              </div>

              <div class="min-w-0">
                <span class="mahado-label">Khi giải đã tồn tại</span>
                <div class="grid grid-cols-2 gap-1.5 rounded-lg border border-line bg-base/60 p-1 text-xs">
                  <button
                    type="button"
                    class="rounded-md px-2.5 py-1.5 font-semibold transition-colors"
                    :class="
                      duplicateMode === 'skip'
                        ? 'bg-accent/15 text-accent'
                        : 'text-muted hover:text-ink'
                    "
                    :disabled="importing"
                    @click="duplicateMode = 'skip'"
                  >
                    Bỏ qua
                  </button>
                  <button
                    type="button"
                    class="rounded-md px-2.5 py-1.5 font-semibold transition-colors"
                    :class="
                      duplicateMode === 'update'
                        ? 'bg-accent/15 text-accent'
                        : 'text-muted hover:text-ink'
                    "
                    :disabled="importing"
                    @click="duplicateMode = 'update'"
                  >
                    Cập nhật
                  </button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="min-w-0">
                <label for="import-range-from" class="mahado-label">Lọc từ tháng (tùy chọn)</label>
                <input
                  id="import-range-from"
                  v-model="rangeFrom"
                  type="month"
                  class="mahado-input min-w-0 py-1.5 text-xs tabular-nums"
                  :disabled="importing"
                />
              </div>
              <div class="min-w-0">
                <label for="import-range-to" class="mahado-label">Đến tháng (tùy chọn)</label>
                <input
                  id="import-range-to"
                  v-model="rangeTo"
                  type="month"
                  class="mahado-input min-w-0 py-1.5 text-xs tabular-nums"
                  :disabled="importing"
                />
              </div>
            </div>

            <!-- File picker & Template downloads -->
            <div class="space-y-2.5 rounded-xl border border-dashed border-line-strong bg-base/45 p-3 sm:p-4">
              <div class="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <label
                  class="mahado-action-btn mahado-action-accent max-w-full cursor-pointer px-3.5 py-2 text-xs font-semibold"
                >
                  <Upload class="h-3.5 w-3.5 shrink-0" />
                  <span class="truncate">{{ selectedFilename ? `Đổi file (${selectedFilename})` : 'Chọn file .CSV hoặc .JSON' }}</span>
                  <input
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    class="hidden"
                    :disabled="importing"
                    @change="handleFileSelect"
                  />
                </label>

                <div class="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    class="mahado-action-btn mahado-action-neutral"
                    @click="downloadSampleCsv"
                  >
                    <Download class="h-3.5 w-3.5" />
                    <span>File mẫu .CSV</span>
                  </button>
                  <button
                    type="button"
                    class="mahado-action-btn mahado-action-neutral"
                    @click="downloadSampleJson"
                  >
                    <Download class="h-3.5 w-3.5" />
                    <span>File mẫu .JSON</span>
                  </button>
                </div>
              </div>
              <p class="text-[11px] leading-relaxed text-muted">
                Hỗ trợ file CSV (Excel UTF-8) hoặc JSON xuất từ Mahado Score. Cột ngày hỗ trợ
                <code class="text-ink-soft">YYYY-MM-DD</code> hoặc
                <code class="text-ink-soft">DD/MM/YYYY</code> theo múi giờ Việt Nam (UTC+7).
              </p>
            </div>

            <!-- Season-only preview (when JSON contains seasons without tournament rows) -->
            <div
              v-if="parsedRows.length === 0 && parsedSeasons.length > 0"
              class="rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-xs text-ink-soft"
            >
              Phát hiện <strong class="text-ink">{{ parsedSeasons.length }}</strong> mùa giải trong file:
              <span class="font-medium text-ink">
                {{ parsedSeasons.map((s) => s.name).join(', ') }}
              </span>
            </div>

            <!-- Preview table -->
            <div v-if="parsedRows.length > 0" class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-semibold uppercase tracking-wider text-muted">
                  Xem trước dữ liệu ({{ filteredParsedRows.length }}/{{ parsedRows.length }} dòng)
                </span>
                <div class="flex items-center gap-3 tabular-nums">
                  <span v-if="seasonsToSend && seasonsToSend.length > 0" class="font-semibold text-accent">
                    {{ seasonsToSend.length }} mùa giải
                  </span>
                  <span class="font-semibold text-win">{{ validRows.length }} hợp lệ</span>
                  <span v-if="invalidCount > 0" class="font-semibold text-loss">
                    {{ invalidCount }} lỗi
                  </span>
                </div>
              </div>

              <div class="max-h-60 overflow-auto rounded-xl border border-line bg-base/40">
                <table class="w-full min-w-[540px] text-left text-xs">
                  <thead class="sticky top-0 border-b border-line bg-sidebar text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th class="px-3 py-2">#</th>
                      <th class="px-3 py-2">Tên giải đấu</th>
                      <th class="px-3 py-2">Thời gian</th>
                      <th class="px-3 py-2">Ngạch</th>
                      <th class="px-3 py-2">Format</th>
                      <th class="px-3 py-2">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-line">
                    <tr
                      v-for="row in filteredParsedRows"
                      :key="row.rowIndex"
                      :class="row.valid ? '' : 'bg-loss/10'"
                    >
                      <td class="px-3 py-2 tabular-nums text-muted">{{ row.rowIndex }}</td>
                      <td class="px-3 py-2">
                        <div class="font-semibold text-ink">{{ row.name || '—' }}</div>
                        <div v-if="row.error" class="text-[11px] text-loss">{{ row.error }}</div>
                      </td>
                      <td class="px-3 py-2 whitespace-nowrap tabular-nums text-ink-soft">
                        {{ row.dateKey }} · {{ row.timeStr }}
                      </td>
                      <td class="px-3 py-2 uppercase text-muted">{{ row.tier }}</td>
                      <td class="px-3 py-2">
                        <FormatBadge :format="row.format" size="xs" />
                      </td>
                      <td class="px-3 py-2">
                        <StatusBadge :status="row.status" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5 sm:py-3.5">
            <button
              type="button"
              class="mahado-btn-secondary w-full sm:w-auto"
              :disabled="importing"
              @click="handleClose"
            >
              Hủy
            </button>
            <button
              type="button"
              class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-950 sm:w-auto"
              :disabled="importing || !canImport"
              @click="confirmImport"
            >
              <Loader2 v-if="importing" class="h-4 w-4 animate-spin" />
              <Upload v-else class="h-4 w-4" />
              <span>
                {{
                  importing
                    ? 'Đang import...'
                    : validRows.length > 0
                      ? `Xác nhận Import (${validRows.length} giải)`
                      : `Xác nhận Import (${seasonsToSend?.length || 0} mùa)`
                }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { AlertCircle, Download, Loader2, Upload, X } from 'lucide-vue-next';
import { extractApiError } from '~/composables/useApi';
import { useSeasonsStore } from '~/stores/seasons';
import type { Season } from '~/types';
import {
  buildScheduleTemplateCsv,
  downloadTextFile,
  exportScheduleToJson,
  parseScheduleImportContent,
  type ExportedSeasonMeta,
  type ParsedScheduleImportRow,
} from '~/utils/exportImport';

const props = defineProps<{
  open: boolean;
  seasons: Season[];
  defaultSeasonId?: string;
}>();

const emit = defineEmits<{
  close: [];
  imported: [
    result: {
      message: string;
      created: number;
      updated: number;
      skipped: number;
      seasonsCreated?: number;
      createdSeasons?: Array<{
        documentId: string;
        name: string;
        slug: string;
        status: string;
      }>;
      errors?: string[];
    },
  ];
}>();

const api = useApi();
const seasonsStore = useSeasonsStore();

const targetSeasonId = ref('');
const duplicateMode = ref<'skip' | 'update'>('skip');
const rangeFrom = ref('');
const rangeTo = ref('');
const selectedFilename = ref('');
const parsedRows = ref<ParsedScheduleImportRow[]>([]);
const parsedSeasons = ref<ExportedSeasonMeta[]>([]);
const errorMsg = ref('');
const importing = ref(false);

const filteredParsedRows = computed(() => {
  if (!rangeFrom.value && !rangeTo.value) return parsedRows.value;
  const fromVal = rangeFrom.value || rangeTo.value;
  const toVal = rangeTo.value || rangeFrom.value;
  const start = fromVal <= toVal ? fromVal : toVal;
  const end = fromVal <= toVal ? toVal : fromVal;

  return parsedRows.value.filter((r) => {
    const mk = r.dateKey?.slice(0, 7) || '';
    if (!/^\d{4}-\d{2}$/.test(mk)) return false;
    return mk >= start && mk <= end;
  });
});

const validRows = computed(() => filteredParsedRows.value.filter((r) => r.valid));
const invalidCount = computed(() => filteredParsedRows.value.length - validRows.value.length);

const seasonsToSend = computed<ExportedSeasonMeta[] | undefined>(() => {
  if (targetSeasonId.value) return undefined;
  if (parsedSeasons.value.length === 0) return undefined;
  if (parsedRows.value.length === 0 || (!rangeFrom.value && !rangeTo.value)) {
    return parsedSeasons.value;
  }

  const referencedSlugs = new Set(
    validRows.value
      .map((r) => (r.season_slug || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const referencedNames = new Set(
    validRows.value
      .map((r) => (r.season || '').trim().toLowerCase())
      .filter(Boolean)
  );

  return parsedSeasons.value.filter((s) => {
    const slugMatch = s.slug && referencedSlugs.has(s.slug.trim().toLowerCase());
    const nameMatch = s.name && referencedNames.has(s.name.trim().toLowerCase());
    return Boolean(slugMatch || nameMatch);
  });
});

const canImport = computed(
  () => validRows.value.length > 0 || (seasonsToSend.value?.length ?? 0) > 0
);

function resetState() {
  targetSeasonId.value = props.defaultSeasonId || '';
  duplicateMode.value = 'skip';
  rangeFrom.value = '';
  rangeTo.value = '';
  selectedFilename.value = '';
  parsedRows.value = [];
  parsedSeasons.value = [];
  errorMsg.value = '';
}

async function handleFileSelect(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  errorMsg.value = '';
  selectedFilename.value = file.name;
  try {
    const content = await file.text();
    const res = parseScheduleImportContent(content, file.name);
    if (res.error) {
      errorMsg.value = res.error;
      parsedRows.value = [];
      parsedSeasons.value = [];
    } else {
      parsedRows.value = res.rows;
      parsedSeasons.value = res.seasons || [];
    }
  } catch {
    errorMsg.value = 'Không thể đọc tệp đã chọn.';
    parsedRows.value = [];
    parsedSeasons.value = [];
  } finally {
    input.value = '';
  }
}

function downloadSampleCsv() {
  downloadTextFile(
    'mahado-schedule-template.csv',
    buildScheduleTemplateCsv(),
    'text/csv;charset=utf-8'
  );
}

function downloadSampleJson() {
  const sampleJson = exportScheduleToJson(
    [
      {
        id: 0,
        documentId: '',
        name: 'Edison Weekly #1',
        slug: 'edison-weekly-1',
        start_date: '2027-01-10T07:30:00.000Z',
        status: 'upcoming',
        tier: 'weekly',
        format: 'edison',
        total_rounds: 0,
      },
      {
        id: 0,
        documentId: '',
        name: 'HAT Monthly Cup #1',
        slug: 'hat-monthly-cup-1',
        start_date: '2027-01-24T12:30:00.000Z',
        status: 'upcoming',
        tier: 'monthly',
        format: 'hat',
        total_rounds: 4,
        challonge_url: 'https://challonge.com/example_slug',
      },
    ],
    { seasonName: 'Season Template' }
  );
  downloadTextFile(
    'mahado-schedule-template.json',
    sampleJson,
    'application/json;charset=utf-8'
  );
}

async function confirmImport() {
  if (!canImport.value) return;
  importing.value = true;
  errorMsg.value = '';
  const isOverride = Boolean(targetSeasonId.value);
  try {
    const res = await api.importSchedule({
      seasonId: targetSeasonId.value || null,
      overrideSeason: isOverride,
      duplicateMode: duplicateMode.value,
      ...(isOverride || !seasonsToSend.value?.length
        ? {}
        : { seasons: seasonsToSend.value }),
      items: validRows.value.map((r) => ({
        name: r.name,
        start_date: r.start_date,
        tier: r.tier,
        format: r.format,
        status: r.status,
        total_rounds: r.total_rounds,
        challonge_url: r.challonge_url,
        challonge_slug: r.challonge_slug,
        season: r.season,
        ...(isOverride
          ? {}
          : {
              season_slug: r.season_slug ?? null,
              season_start_date: r.season_meta?.start_date ?? null,
              season_end_date: r.season_meta?.end_date ?? null,
              season_status: r.season_meta?.status ?? null,
              season_description: r.season_meta?.description ?? null,
              season_meta: r.season_meta ?? null,
            }),
      })),
    });
    try {
      await seasonsStore.fetchSeasons(true);
    } catch {
      // Non-blocking refresh: import already succeeded on backend
    }
    emit('imported', res);
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    importing.value = false;
  }
}

function handleClose() {
  if (importing.value) return;
  emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open && !importing.value) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) resetState();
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
