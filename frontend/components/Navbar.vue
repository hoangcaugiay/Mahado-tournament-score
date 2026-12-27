<template>
  <header class="sticky top-0 z-40 border-b border-line bg-base">
    <div class="mx-auto flex h-14 max-w-[1280px] items-center gap-6 px-4 sm:px-6 lg:px-8">
      <NuxtLink to="/" class="flex shrink-0 items-center gap-2.5">
        <span
          class="grid h-7 w-7 place-items-center rounded-md bg-accent font-display text-base font-extrabold leading-none text-white"
        >
          M
        </span>
        <span class="font-display text-xl font-bold uppercase tracking-wider text-ink">
          Mahado <span class="text-muted font-semibold">Score</span>
        </span>
      </NuxtLink>

      <nav class="hidden items-center gap-1 text-sm md:flex">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="rounded-md px-3 py-1.5 font-medium transition-colors duration-150"
          :class="
            isActive(item.to)
              ? 'bg-elevated text-ink'
              : 'text-muted hover:text-ink'
          "
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="ml-auto flex items-center gap-2.5">
        <ThemeToggle />
        <NuxtLink
          :to="auth.isAuthenticated ? '/admin' : '/admin/login'"
          class="mahado-btn-secondary hidden py-1.5 text-xs sm:inline-flex"
        >
          {{ auth.isAuthenticated ? 'Quản trị' : 'Đăng nhập' }}
        </NuxtLink>

        <button
          type="button"
          class="grid h-8 w-8 place-items-center rounded-md border border-line bg-surface text-muted transition-colors hover:text-ink md:hidden"
          aria-label="Mở menu"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" class="h-4 w-4" />
          <Menu v-else class="h-4 w-4" />
        </button>
      </div>
    </div>

    <div v-if="mobileOpen" class="border-t border-line bg-surface px-4 py-2 md:hidden">
      <NuxtLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="block rounded-md px-3 py-2 text-sm font-medium transition-colors"
        :class="isActive(item.to) ? 'bg-elevated text-ink' : 'text-muted hover:text-ink'"
        @click="mobileOpen = false"
      >
        {{ item.label }}
      </NuxtLink>
      <NuxtLink
        :to="auth.isAuthenticated ? '/admin' : '/admin/login'"
        class="mt-1 block rounded-md border-t border-line px-3 py-2 pt-2.5 text-sm font-medium text-accent"
        @click="mobileOpen = false"
      >
        {{ auth.isAuthenticated ? 'Bảng điều khiển Admin' : 'Đăng nhập Admin' }}
      </NuxtLink>
    </div>
  </header>
</template>

<script setup lang="ts">
import { Menu, X } from 'lucide-vue-next';
import { useAuthStore } from '~/stores/auth';

const route = useRoute();
const auth = useAuthStore();
const mobileOpen = ref(false);

const navItems = [
  { to: '/', label: 'Bảng xếp hạng' },
  { to: '/tournaments', label: 'Giải đấu' },
];

function isActive(to: string): boolean {
  if (to === '/') return route.path === '/';
  return route.path.startsWith(to);
}
</script>
