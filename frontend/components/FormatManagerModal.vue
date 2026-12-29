<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="open"
        class="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-2.5 sm:p-4"
        @click.self="handleClose"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="format-manager-title"
          class="mahado-card relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden border-line-strong bg-surface shadow-xl"
        >
          <!-- Header -->
          <div class="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:items-center sm:px-5 sm:py-4">
            <div class="min-w-0">
              <h2
                id="format-manager-title"
                class="break-words font-display text-lg font-bold uppercase tracking-wide text-ink sm:text-xl"
              >
                Quản lý Format giải đấu
              </h2>
              <p class="mt-0.5 text-xs text-muted">
                Thêm format mới, tải lên icon đại diện hoặc tùy chỉnh màu hiển thị.
              </p>
            </div>
            <button
              type="button"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-muted transition-colors hover:border-line hover:bg-elevated hover:text-ink"
              aria-label="Đóng"
              :disabled="saving"
              @click="handleClose"
            >
              <X class="h-4 w-4" />
            </button>
          </div>

          <div class="flex-1 space-y-4 overflow-y-auto p-4 sm:space-y-5 sm:p-5">
            <div
              v-if="errorMsg"
              class="flex items-start gap-2 rounded-lg border border-loss/40 bg-loss/10 px-3 py-2.5 text-xs font-medium text-loss"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
              <span>{{ errorMsg }}</span>
            </div>

            <!-- Form Add / Edit Format -->
            <form
              class="space-y-3.5 rounded-xl border border-line bg-base/55 p-3.5 sm:p-4"
              @submit.prevent="handleSubmit"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h3 class="font-display text-sm font-bold uppercase tracking-wider text-ink">
                  {{ form.documentId ? 'Chỉnh sửa format' : 'Thêm format mới' }}
                </h3>
                <button
                  v-if="form.documentId"
                  type="button"
                  class="text-xs font-medium text-accent hover:underline"
                  @click="resetForm"
                >
                  + Thêm mới
                </button>
              </div>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label for="fmt-name" class="mahado-label">Tên format *</label>
                  <input
                    id="fmt-name"
                    v-model="form.name"
                    type="text"
                    required
                    minlength="1"
                    placeholder="Ví dụ: GOAT, Tengu, Speed Duel..."
                    class="mahado-input"
                    :disabled="saving"
                  />
                </div>

                <div>
                  <label for="fmt-short" class="mahado-label">Ký hiệu ngắn (khi chưa có ảnh)</label>
                  <input
                    id="fmt-short"
                    v-model="form.short_label"
                    type="text"
                    maxlength="6"
                    placeholder="Tự lấy từ tên (VD: GOAT)"
                    class="mahado-input uppercase"
                    :disabled="saving"
                  />
                </div>
              </div>

              <!-- Color Preset Picker -->
              <div>
                <span class="mahado-label">Màu nhận diện</span>
                <div class="flex flex-wrap gap-2">
                  <button
                    v-for="preset in FORMAT_COLOR_PRESETS"
                    :key="preset.value"
                    type="button"
                    class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors duration-100"
                    :class="
                      form.color === preset.value
                        ? preset.activeTabClass
                        : 'border-line bg-surface text-muted hover:border-line-strong hover:text-ink'
                    "
                    :disabled="saving"
                    @click="form.color = preset.value"
                  >
                    <span class="h-2.5 w-2.5 rounded-full" :class="preset.dotClass"></span>
                    <span>{{ preset.label }}</span>
                  </button>
                </div>
              </div>

              <!-- Icon Upload / URL -->
              <div class="space-y-2">
                <span class="mahado-label">Icon đại diện (PNG, WebP, SVG, JPG — tùy chọn)</span>
                <div class="flex flex-wrap items-center gap-3">
                  <div
                    class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface p-1"
                  >
                    <img
                      v-if="previewIconSrc"
                      :src="previewIconSrc"
                      alt="Preview icon"
                      class="h-8 w-8 object-contain"
                    />
                    <span
                      v-else
                      class="font-display text-xs font-bold uppercase"
                      :class="selectedPreset.titleClass"
                    >
                      {{ previewShortLabel }}
                    </span>
                  </div>

                  <label
                    class="mahado-action-btn mahado-action-neutral cursor-pointer px-3 py-1.5 text-xs font-semibold"
                  >
                    <Upload class="h-3.5 w-3.5" />
                    <span>{{ uploadingIcon ? 'Đang tải...' : 'Tải ảnh icon' }}</span>
                    <input
                      type="file"
                      accept="image/*"
                      class="hidden"
                      :disabled="saving || uploadingIcon"
                      @change="handleIconFileChange"
                    />
                  </label>

                  <button
                    v-if="form.iconId || form.icon_url"
                    type="button"
                    class="text-xs font-medium text-loss hover:underline"
                    :disabled="saving"
                    @click="clearIcon"
                  >
                    Gỡ ảnh
                  </button>
                </div>

                <input
                  v-model="form.icon_url"
                  type="text"
                  placeholder="Hoặc dán link ảnh icon (/images/... hoặc https://...)"
                  class="mahado-input text-xs"
                  :disabled="saving"
                />
              </div>

              <div class="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="submit"
                  class="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-accent-hover disabled:opacity-50 sm:w-auto dark:text-zinc-950"
                  :disabled="saving || uploadingIcon"
                >
                  <Loader2 v-if="saving" class="h-3.5 w-3.5 animate-spin" />
                  <Save v-else class="h-3.5 w-3.5" />
                  <span>{{ saving ? 'Đang lưu...' : form.documentId ? 'Lưu cập nhật' : 'Thêm format' }}</span>
                </button>
              </div>
            </form>

            <!-- Existing Formats List -->
            <div class="space-y-2">
              <div class="text-xs font-semibold uppercase tracking-wider text-muted">
                Danh sách format hiện có ({{ formatsStore.formats.length }})
              </div>
              <div class="divide-y divide-line overflow-hidden rounded-xl border border-line bg-base/40">
                <div
                  v-for="item in formatsStore.formats"
                  :key="item.documentId || item.slug"
                  class="flex items-center justify-between gap-2.5 px-3 py-2.5 sm:gap-3 sm:px-3.5"
                >
                  <div class="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    <FormatBadge :format="item.slug" class="shrink-0" />
                    <div class="min-w-0 flex-1">
                      <div class="truncate text-sm font-semibold text-ink">{{ item.name }}</div>
                      <div class="truncate text-[11px] text-muted">slug: {{ item.slug }}</div>
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      class="mahado-action-icon"
                      title="Chỉnh sửa format"
                      aria-label="Chỉnh sửa format"
                      @click="startEdit(item)"
                    >
                      <Pencil class="h-3.5 w-3.5" />
                    </button>
                    <button
                      v-if="!isBuiltinDefault(item.slug)"
                      type="button"
                      class="mahado-action-icon-danger"
                      title="Xóa format"
                      aria-label="Xóa format"
                      :disabled="deletingId === item.documentId"
                      @click="removeFormat(item)"
                    >
                      <Trash2 class="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { AlertCircle, Loader2, Pencil, Save, Trash2, Upload, X } from 'lucide-vue-next';
import { extractApiError } from '~/composables/useApi';
import { useFormatsStore } from '~/stores/formats';
import { useTournamentDataStore } from '~/stores/tournamentData';
import type { FormatColorPreset, TournamentFormatItem } from '~/types';
import { FORMAT_COLOR_PRESETS, getFormatColorPalette } from '~/utils/format';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  saved: [item: TournamentFormatItem];
}>();

const api = useApi();
const formatsStore = useFormatsStore();
const dataStore = useTournamentDataStore();

const saving = ref(false);
const uploadingIcon = ref(false);
const deletingId = ref('');
const errorMsg = ref('');

const form = reactive<{
  documentId: string;
  name: string;
  short_label: string;
  color: FormatColorPreset;
  iconId: number | null;
  uploadedMediaUrl: string;
  icon_url: string;
}>({
  documentId: '',
  name: '',
  short_label: '',
  color: 'cyan',
  iconId: null,
  uploadedMediaUrl: '',
  icon_url: '',
});

const selectedPreset = computed(() => getFormatColorPalette(form.color));

const previewShortLabel = computed(() => {
  const s = form.short_label.trim() || form.name.trim();
  return s ? s.slice(0, 6).toUpperCase() : 'FMT';
});

const previewIconSrc = computed(() => {
  if (form.uploadedMediaUrl) return api.getMediaUrl(form.uploadedMediaUrl);
  const raw = form.icon_url.trim();
  if (!raw) return null;
  return raw.startsWith('/') ? raw : api.getMediaUrl(raw);
});

function isBuiltinDefault(slug?: string) {
  const s = String(slug || '').toLowerCase();
  return s === 'edison' || s === 'hat';
}

function resetForm() {
  errorMsg.value = '';
  form.documentId = '';
  form.name = '';
  form.short_label = '';
  form.color = 'amber';
  form.iconId = null;
  form.uploadedMediaUrl = '';
  form.icon_url = '';
}

function startEdit(item: TournamentFormatItem) {
  errorMsg.value = '';
  form.documentId = item.documentId;
  form.name = item.name || '';
  form.short_label = item.short_label || '';
  form.color = (item.color as FormatColorPreset) || 'cyan';
  form.iconId = item.icon?.id ?? null;
  form.uploadedMediaUrl = item.icon?.url || '';
  form.icon_url = item.icon_url || '';
}

function clearIcon() {
  form.iconId = null;
  form.uploadedMediaUrl = '';
  form.icon_url = '';
}

async function handleIconFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  uploadingIcon.value = true;
  errorMsg.value = '';
  try {
    const uploaded = await api.uploadFile(file);
    form.iconId = uploaded.id;
    form.uploadedMediaUrl = uploaded.url;
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    uploadingIcon.value = false;
    input.value = '';
  }
}

async function handleSubmit() {
  const name = form.name.trim();
  if (!name) {
    errorMsg.value = 'Vui lòng nhập tên format.';
    return;
  }
  saving.value = true;
  errorMsg.value = '';
  try {
    const payload = {
      name,
      short_label: form.short_label.trim() || name.slice(0, 6).toUpperCase(),
      color: form.color,
      icon: form.iconId,
      icon_url: form.icon_url.trim() || null,
    };

    let savedItem: TournamentFormatItem;
    if (form.documentId && !form.documentId.startsWith('builtin-')) {
      savedItem = await formatsStore.updateFormat(form.documentId, payload);
    } else {
      savedItem = await formatsStore.createFormat({
        ...payload,
        sort_order: formatsStore.formats.length + 1,
      });
    }

    dataStore.invalidateAll();
    emit('saved', savedItem);
    resetForm();
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    saving.value = false;
  }
}

async function removeFormat(item: TournamentFormatItem) {
  if (!confirm(`Xóa format "${item.name}"? Các giải đã gán format này vẫn giữ nguyên tên mã "${item.slug}".`)) {
    return;
  }
  deletingId.value = item.documentId;
  errorMsg.value = '';
  try {
    await formatsStore.deleteFormat(item.documentId);
    await formatsStore.fetchFormats(true);
    dataStore.invalidateAll();
    if (form.documentId === item.documentId) resetForm();
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    deletingId.value = '';
  }
}

function handleClose() {
  if (saving.value || uploadingIcon.value) return;
  emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open && !saving.value) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      resetForm();
      if (!formatsStore.loaded) {
        formatsStore.fetchFormats().catch(() => {});
      }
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
