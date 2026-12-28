<template>
  <div class="mx-auto max-w-sm py-12 sm:py-20">
    <div class="mb-6 space-y-1.5 text-center">
      <div class="font-display text-xs font-bold uppercase tracking-[0.16em] text-accent">
        Mahado Admin
      </div>
      <h1 class="mahado-display-title">Đăng nhập quản trị</h1>
      <p class="pt-1 text-sm text-muted">
        Dành cho Admin quản lý mùa giải, giải đấu và điểm số.
      </p>
    </div>

    <div class="mahado-card p-6">
      <div
        v-if="errorMsg"
        class="mb-4 flex items-start gap-2 rounded-lg border border-loss/30 bg-loss/10 px-3.5 py-2.5 text-sm text-loss"
      >
        <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
        <span>{{ errorMsg }}</span>
      </div>

      <form class="space-y-4" @submit.prevent="handleLogin">
        <div>
          <label class="mahado-label" for="identifier">Email hoặc username</label>
          <input
            id="identifier"
            v-model="identifier"
            type="text"
            required
            autocomplete="username"
            placeholder="Tên đăng nhập hoặc email"
            class="mahado-input"
          />
        </div>

        <div>
          <label class="mahado-label" for="password">Mật khẩu</label>
          <input
            id="password"
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            placeholder="••••••••"
            class="mahado-input"
          />
        </div>

        <button
          type="submit"
          class="mahado-btn-primary w-full py-2.5"
          :disabled="submitting"
        >
          {{ submitting ? 'Đang xác thực…' : 'Đăng nhập' }}
        </button>
      </form>
    </div>

    <p class="mt-5 text-center text-xs text-muted">
      Tài khoản được cấp qua Strapi Admin (role
      <code class="rounded bg-elevated px-1 py-0.5 text-ink">tournament_admin</code>).
    </p>
  </div>
</template>

<script setup lang="ts">
import { AlertCircle } from 'lucide-vue-next';
import { useAuthStore } from '~/stores/auth';
import { extractApiError } from '~/composables/useApi';

definePageMeta({
  middleware: [
    async () => {
      const auth = useAuthStore();
      if (!auth.isAuthenticated) return;
      if (!auth.verifiedSession) {
        const me = await auth.fetchMe();
        if (!me) return;
      }
      return navigateTo('/admin');
    },
  ],
});

const auth = useAuthStore();
const route = useRoute();

const identifier = ref('');
const password = ref('');
const submitting = ref(false);
const errorMsg = ref('');

async function handleLogin() {
  submitting.value = true;
  errorMsg.value = '';
  try {
    await auth.login(identifier.value.trim(), password.value);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin';
    await navigateTo(redirect);
  } catch (err) {
    errorMsg.value = extractApiError(err);
  } finally {
    submitting.value = false;
  }
}
</script>
