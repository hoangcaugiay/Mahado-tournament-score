<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-import-title"
        @click.self="handleClose"
      >
        <div
          class="modal-panel flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl sm:max-h-[90vh]"
        >
          <!-- Header -->
          <div class="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:items-center sm:px-5 sm:py-4">
            <div class="min-w-0">
              <div class="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                Nhập dữ liệu từ CSV / JSON
              </div>
              <h2
                id="leaderboard-import-title"
                class="mt-0.5 break-words font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-2xl"
              >
                Import Bảng xếp hạng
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

          <div class="flex-1 space-y-4 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">
            <div
              v-if="errorMsg"
              class="flex items-start gap-2 rounded-lg border border-loss/40 bg-loss/10 px-3 py-2.5 text-xs font-medium text-loss"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ errorMsg }}</span>
            </div>

            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div class="min-w-0">
                <label for="import-lb-season" class="mahado-label">Mùa giải nhận điểm *</label>
                <select
                  id="import-lb-season"
                  v-model="targetSeasonId"
                  class="mahado-input min-w-0 max-w-full truncate"
                  :disabled="importing"
                >
                  <option value="">Tự chọn mùa đang diễn ra</option>
                  <option v-for="s in seasons" :key="s.documentId" :value="s.documentId">
                    {{ s.name }}
                  </option>
                </select>
              </div>

              <div class="min-w-0">
                <label for="import-lb-name" class="mahado-label">Tên giải / Đợt ghi nhận</label>
                <input
                  id="import-lb-name"
                  v-model="snapshotName"
                  type="text"
                  placeholder="VD: Import BXH Tháng 1"
                  class="mahado-input"
                  :disabled="importing"
                />
              </div>
            </div>

            <!-- Format Selector -->
            <div>
              <span class="mahado-label">Format của bảng xếp hạng *</span>
              <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button
                  v-for="fmt in formatsStore.activeFormats"
                  :key="fmt.slug"
                  type="button"
                  :aria-label="fmt.name"
                  :title="fmt.name"
                  :disabled="importing"
                  class="flex h-10 items-center justify-center rounded-lg border px-3 transition-colors duration-100"
                  :class="
                    targetFormat === fmt.slug
                      ? formatsStore.getFormatPalette(fmt.slug).activeTabClass
                      : 'border-line bg-base/60 opacity-70 hover:border-line-strong hover:opacity-100'
                  "
                  @click="targetFormat = fmt.slug"
                >
                  <FormatIcon :format="fmt.slug" size="md" />
                </button>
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
                Hệ thống sẽ tự động khớp/tạo người chơi và lưu thành 1 giải đã kết thúc thuộc mùa + format đã chọn để giữ đồng bộ điểm số toàn trang.
              </p>
            </div>

            <!-- Preview table -->
            <div v-if="parsedRows.length > 0" class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-semibold uppercase tracking-wider text-muted">
                  Xem trước ({{ parsedRows.length }} người chơi)
                </span>
                <div class="flex items-center gap-3 tabular-nums">
                  <span class="font-semibold text-win">{{ validRows.length }} hợp lệ</span>
                  <span v-if="invalidCount > 0" class="font-semibold text-loss">
                    {{ invalidCount }} lỗi
                  </span>
                </div>
              </div>

              <div class="max-h-60 overflow-auto rounded-xl border border-line bg-base/40">
                <table class="w-full min-w-[480px] text-left text-xs">
                  <thead class="sticky top-0 border-b border-line bg-sidebar text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th class="px-3 py-2">#</th>
                      <th class="px-3 py-2">Người chơi</th>
                      <th class="px-3 py-2">Challonge</th>
                      <th class="px-3 py-2 text-center">T–H–B</th>
                      <th class="px-3 py-2 text-right">Tổng điểm</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-line">
                    <tr
                      v-for="row in parsedRows"
                      :key="row.rowIndex"
                      :class="row.valid ? '' : 'bg-loss/10'"
                    >
                      <td class="px-3 py-2 tabular-nums text-muted">{{ row.rowIndex }}</td>
                      <td class="px-3 py-2">
                        <div class="font-semibold text-ink">{{ row.name || '—' }}</div>
                        <div v-if="row.error" class="text-[11px] text-loss">{{ row.error }}</div>
                      </td>
                      <td class="px-3 py-2 text-muted">{{ row.challonge_username || '—' }}</td>
                      <td class="px-3 py-2 text-center font-semibold tabular-nums">
                        <span class="text-win">{{ row.wins }}</span>–<span class="text-draw">{{ row.draws }}</span>–<span class="text-loss">{{ row.losses }}</span>
                      </td>
                      <td class="px-3 py-2 text-right font-bold tabular-nums text-gold">
                        {{ row.total_points.toFixed(1) }}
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
              class="mahado-btn-secondary w-full justify-center sm:w-auto"
              :disabled="importing"
              @click="handleClose"
            >
              Hủy
            </button>
            <button
              type="button"
              class="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-950 sm:w-auto"
              :disabled="importing || validRows.length === 0"
              @click="confirmImport"
            >
              <Loader2 v-if="importing" class="h-4 w-4 animate-spin" />
              <Upload v-else class="h-4 w-4" />
              <span>
                {{ importing ? 'Đang import...' : `Xác nhận Import (${validRows.length})` }}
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
import { useFormatsStore } from '~/stores/formats';
import type { Season } from '~/types';
import {
  buildLeaderboardTemplateCsv,
  downloadTextFile,
  parseLeaderboardImportContent,
  type ParsedLeaderboardImportRow,
} from '~/utils/exportImport';

const props = defineProps<{
  open: boolean;
  seasons: Season[];
  defaultSeasonId?: string;
  defaultFormat?: string;
}>();

const emit = defineEmits<{
  close: [];
  imported: [result: { message: string; playersCount: number }];
}>();

const api = useApi();
const formatsStore = useFormatsStore();

const targetSeasonId = ref('');
const targetFormat = ref('edison');
const snapshotName = ref('');
const selectedFilename = ref('');
const parsedRows = ref<ParsedLeaderboardImportRow[]>([]);
const errorMsg = ref('');
const importing = ref(false);

const validRows = computed(() => parsedRows.value.filter((r) => r.valid));
const invalidCount = computed(() => parsedRows.value.length - validRows.value.length);

function resetState() {
  targetSeasonId.value = props.defaultSeasonId || '';
  targetFormat.value =
    props.defaultFormat && props.defaultFormat !== 'all' ? props.defaultFormat : 'edison';
  snapshotName.value = '';
  selectedFilename.value = '';
  parsedRows.value = [];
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
    const res = parseLeaderboardImportContent(content, file.name);
    if (res.error) {
      errorMsg.value = res.error;
      parsedRows.value = [];
    } else {
      parsedRows.value = res.rows;
    }
  } catch {
    errorMsg.value = 'Không thể đọc tệp đã chọn.';
    parsedRows.value = [];
  } finally {
    input.value = '';
  }
}

function downloadSampleCsv() {
  downloadTextFile(
    'mahado-leaderboard-template.csv',
    buildLeaderboardTemplateCsv(),
    'text/csv;charset=utf-8'
  );
}

function downloadSampleJson() {
  const sample = JSON.stringify(
    {
      type: 'mahado_leaderboard',
      leaderboard: [
        {
          rank: 1,
          player: { name: 'Nguyễn Văn A', nickname: 'Ace', challonge_username: 'van_a' },
          wins: 4,
          draws: 0,
          losses: 1,
          total_points: 4.0,
        },
        {
          rank: 2,
          player: { name: 'Trần Thị B', nickname: null, challonge_username: 'thi_b' },
          wins: 3,
          draws: 1,
          losses: 1,
          total_points: 3.5,
        },
      ],
    },
    null,
    2
  );
  downloadTextFile(
    'mahado-leaderboard-template.json',
    sample,
    'application/json;charset=utf-8'
  );
}

async function confirmImport() {
  if (validRows.value.length === 0) return;
  importing.value = true;
  errorMsg.value = '';
  try {
    const res = await api.importLeaderboard({
      seasonId: targetSeasonId.value || null,
      format: targetFormat.value,
      tournamentName: snapshotName.value.trim() || null,
      entries: validRows.value.map((r) => ({
        name: r.name,
        nickname: r.nickname,
        challonge_username: r.challonge_username,
        wins: r.wins,
        draws: r.draws,
        losses: r.losses,
        byes: r.byes,
        total_points: r.total_points,
      })),
    });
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
