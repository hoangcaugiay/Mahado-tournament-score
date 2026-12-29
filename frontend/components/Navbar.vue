<template>
  <header class="sticky top-0 z-40 border-b border-line bg-sidebar">
    <div class="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
      <!-- Sidebar toggle button on split pages -->
      <button
        v-if="hasSidebar"
        type="button"
        class="hidden h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-surface text-muted transition-colors duration-150 hover:border-accent/50 hover:bg-elevated hover:text-ink lg:grid"
        :title="sidebar.isOpen.value ? 'Thu gọn thanh mục lục' : 'Mở thanh mục lục'"
        :aria-label="sidebar.isOpen.value ? 'Thu gọn thanh mục lục' : 'Mở thanh mục lục'"
        :aria-expanded="sidebar.isOpen.value"
        @click="sidebar.toggle()"
      >
        <PanelLeftClose v-if="sidebar.isOpen.value" class="h-4 w-4 text-accent" />
        <PanelLeftOpen v-else class="h-4 w-4" />
      </button>

      <NuxtLink to="/calendar" class="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <span
          class="grid h-7 w-7 place-items-center rounded-md bg-gold font-display text-base font-extrabold leading-none text-zinc-950"
        >
          M
        </span>
        <span class="text-sm font-bold tracking-tight text-ink sm:text-[15px]">
          Mahado Score
        </span>
      </NuxtLink>

      <!-- Desktop primary nav tabs beside logo -->
      <nav class="ml-3 hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
        <NuxtLink
          v-for="tab in navTabs"
          :key="tab.to"
          :to="tab.to"
          class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150"
          :class="
            isTabActive(tab)
              ? 'border-accent/40 bg-accent/15 font-semibold text-accent'
              : 'border-transparent text-ink-soft hover:bg-elevated/60 hover:text-ink'
          "
        >
          <component :is="tab.icon" class="h-3.5 w-3.5 shrink-0" />
          <span>{{ tab.label }}</span>
        </NuxtLink>
      </nav>

      <!-- Mobile sidebar toggle -->
      <button
        v-if="hasSidebar"
        type="button"
        class="ml-1 inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line bg-surface px-2 text-[11px] font-medium text-ink-soft transition-colors hover:bg-elevated sm:gap-1.5 sm:px-2.5 sm:text-xs lg:hidden"
        :aria-expanded="sidebar.isOpen.value"
        :aria-label="sidebar.isOpen.value ? 'Thu gọn mục lục' : 'Mở mục lục'"
        @click="sidebar.toggle()"
      >
        <PanelLeft class="h-3.5 w-3.5 text-accent" />
        <span>Mục lục</span>
      </button>

      <div class="ml-auto flex shrink-0 items-center gap-2 sm:gap-2.5">
        <ThemeToggle />
        <NuxtLink
          :to="auth.isAuthenticated ? '/admin' : '/admin/login'"
          class="mahado-btn-secondary py-1.5 px-2.5 text-xs sm:px-3.5"
        >
          {{ auth.isAuthenticated ? 'Quản trị' : 'Đăng nhập' }}
        </NuxtLink>
      </div>
    </div>

    <!-- Mobile secondary scrollable nav row -->
    <nav
      class="flex items-center gap-1.5 overflow-x-auto border-t border-line px-3 py-1.5 sm:px-6 md:hidden"
      aria-label="Điều hướng chính"
    >
      <NuxtLink
        v-for="tab in navTabs"
        :key="tab.to"
        :to="tab.to"
        class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150"
        :class="
          isTabActive(tab)
            ? 'border-accent/40 bg-accent/15 font-semibold text-accent'
            : 'border-transparent text-ink-soft hover:bg-elevated/60 hover:text-ink'
        "
      >
        <component :is="tab.icon" class="h-3.5 w-3.5 shrink-0" />
        <span>{{ tab.label }}</span>
      </NuxtLink>
    </nav>
  </header>
</template>

<script setup lang="ts">
import {
  BarChart3,
  CalendarDays,
  List,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next';
import { useAuthStore } from '~/stores/auth';

const route = useRoute();
const auth = useAuthStore();
const sidebar = useSidebar();

const hasSidebar = computed(
  () =>
    route.path === '/' ||
    route.path === '/calendar' ||
    route.path === '/leaderboard' ||
    route.path.startsWith('/tournaments')
);

interface NavTab {
  to: string;
  label: string;
  icon: any;
  match: (path: string) => boolean;
}

const navTabs: NavTab[] = [
  {
    to: '/calendar',
    label: 'Lịch giải đấu',
    icon: CalendarDays,
    match: (path) => path === '/calendar',
  },
  {
    to: '/leaderboard',
    label: 'Bảng xếp hạng',
    icon: BarChart3,
    match: (path) => path === '/leaderboard',
  },
  {
    to: '/tournaments',
    label: 'Tất cả giải đấu',
    icon: List,
    match: (path) => path.startsWith('/tournaments'),
  },
];

function isTabActive(tab: NavTab): boolean {
  return tab.match(route.path);
}
</script>
