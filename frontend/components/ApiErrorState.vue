<template>
  <div class="mahado-card px-4 py-10 text-center sm:px-10 sm:py-16">
    <div class="mx-auto max-w-md space-y-5">
      <div
        class="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-loss/30 bg-loss/10 text-loss"
      >
        <WifiOff v-if="isNetworkError" class="h-6 w-6" />
        <SearchX v-else-if="isNotFound" class="h-6 w-6" />
        <ServerCrash v-else class="h-6 w-6" />
      </div>

      <div class="space-y-2">
        <div class="font-display text-xs font-bold uppercase tracking-[0.16em] text-loss">
          {{ badgeText }}
        </div>
        <h2 class="break-words font-display text-xl font-bold uppercase tracking-wide text-ink sm:text-3xl">
          {{ friendlyTitle }}
        </h2>
        <p class="text-sm leading-relaxed text-muted">
          {{ friendlyDescription }}
        </p>
      </div>

      <div
        v-if="message"
        class="mx-auto overflow-x-auto rounded-lg border border-line bg-base px-3 py-2 text-left font-mono text-[11px] text-muted break-all"
      >
        {{ message }}
      </div>

      <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          v-if="showRetry"
          type="button"
          class="mahado-btn-primary"
          :disabled="retrying"
          @click="emit('retry')"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': retrying }" />
          {{ retrying ? 'Đang kết nối lại…' : 'Thử kết nối lại' }}
        </button>

        <NuxtLink
          v-if="backTo"
          :to="backTo"
          class="mahado-btn-secondary"
        >
          <ArrowLeft class="h-4 w-4" />
          {{ backLabel || 'Quay lại' }}
        </NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, RefreshCw, SearchX, ServerCrash, WifiOff } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    message?: string;
    retrying?: boolean;
    showRetry?: boolean;
    backTo?: string;
    backLabel?: string;
  }>(),
  {
    message: '',
    retrying: false,
    showRetry: true,
    backTo: '',
    backLabel: '',
  }
);

const emit = defineEmits<{
  retry: [];
}>();

const lowerMsg = computed(() => (props.message || '').toLowerCase());

const isNetworkError = computed(
  () =>
    lowerMsg.value.includes('networkerror') ||
    lowerMsg.value.includes('failed to fetch') ||
    lowerMsg.value.includes('no response') ||
    lowerMsg.value.includes('econnrefused') ||
    lowerMsg.value.includes('fetch failed')
);

const isNotFound = computed(
  () =>
    lowerMsg.value.includes('404') ||
    lowerMsg.value.includes('không tìm thấy') ||
    lowerMsg.value.includes('not found')
);

const badgeText = computed(() => {
  if (isNetworkError.value) return 'Mất kết nối máy chủ';
  if (isNotFound.value) return 'Không tìm thấy';
  return 'Lỗi API';
});

const friendlyTitle = computed(() => {
  if (isNetworkError.value) return 'Không thể kết nối tới API';
  if (isNotFound.value) return 'Không tìm thấy dữ liệu';
  return 'Không thể tải dữ liệu giải đấu';
});

const friendlyDescription = computed(() => {
  if (isNetworkError.value) {
    return 'Máy chủ Strapi API hiện không phản hồi hoặc chưa được khởi động. Vui lòng kiểm tra lại backend rồi thử kết nối lại.';
  }
  if (isNotFound.value) {
    return 'Nội dung bạn đang tìm không tồn tại hoặc đã bị xóa khỏi hệ thống.';
  }
  return 'Hệ thống gặp sự cố khi lấy dữ liệu từ máy chủ. Bạn có thể thử tải lại sau ít giây.';
});
</script>
