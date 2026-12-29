<template>
  <aside
    class="w-full shrink-0 bg-sidebar transition-[width,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden lg:border-b-0"
    :class="
      sidebar.isOpen.value
        ? 'border-b border-line lg:w-[272px] lg:border-r lg:border-line'
        : 'border-b-0 lg:w-0 lg:border-r-0'
    "
  >
    <!-- Desktop sidebar -->
    <div
      class="hidden h-full w-[272px] flex-col justify-between overflow-y-auto transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex"
      :class="
        sidebar.isOpen.value
          ? 'translate-x-0 opacity-100'
          : '-translate-x-4 pointer-events-none opacity-0'
      "
    >
      <div>
        <div class="border-b border-line p-4">
          <SeasonSelector
            :model-value="seasonId"
            :seasons="seasons"
            :allow-all="allowAllSeasons"
            @update:model-value="(val) => emit('update:seasonId', val)"
          />
        </div>

        <nav class="py-4" aria-label="Mục lục ngạch giải">
          <div class="relative">
            <!-- Sliding color indicator aligned strictly to ul/li offsetParent -->
            <div
              class="pointer-events-none absolute left-0 right-0 top-0 z-0 transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              :style="{
                transform: `translateY(${sidebar.indicatorTop.value}px)`,
                height: `${sidebar.indicatorHeight.value}px`,
                opacity: indicatorVisible ? 1 : 0,
              }"
            >
              <div class="h-full w-full sidebar-active-wash border-l-[3px] border-accent"></div>
            </div>

            <ul ref="listRef" class="relative z-10">
              <li
                v-for="(item, idx) in navItems"
                :key="item.key"
                :ref="(el) => setItemRef(idx, el)"
              >
                <NuxtLink
                  :to="item.to"
                  class="flex items-center gap-3 px-4 py-2.5 transition-colors duration-200"
                  :class="
                    isItemActive(item)
                      ? 'text-accent'
                      : 'text-ink-soft hover:bg-elevated/45 hover:text-ink'
                  "
                >
                  <span
                    class="font-display text-sm font-semibold tabular-nums tracking-wider transition-colors duration-200"
                    :class="isItemActive(item) ? 'text-accent' : 'text-muted'"
                  >
                    {{ item.index }}
                  </span>
                  <span class="truncate font-display text-[15px] font-bold uppercase tracking-wide">
                    {{ item.label }}
                  </span>
                </NuxtLink>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div class="shrink-0 border-t border-line px-4 py-3.5 text-xs text-muted">
        Trạng thái: <span class="font-medium" :class="seasonStatusClass">{{ seasonStatusText }}</span>
        <template v-if="playersCount !== undefined">
          · <span class="tabular-nums text-ink-soft">{{ playersCount }} người chơi</span>
        </template>
      </div>
    </div>

    <!-- Mobile collapsible panel -->
    <div
      class="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden"
      :class="
        sidebar.isOpen.value
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
      "
      :aria-hidden="!sidebar.isOpen.value"
    >
      <div class="overflow-hidden">
        <div class="space-y-2.5 px-3 py-3 sm:px-6">
          <div class="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span class="shrink-0 font-display text-xs font-bold uppercase tracking-wider text-muted">
              Mùa
            </span>
            <div class="min-w-0 flex-1">
              <SeasonSelector
                :model-value="seasonId"
                :seasons="seasons"
                :allow-all="allowAllSeasons"
                @update:model-value="(val) => emit('update:seasonId', val)"
              />
            </div>
          </div>

          <nav aria-label="Mục lục ngạch giải">
            <div class="flex flex-wrap gap-1.5">
              <NuxtLink
                v-for="item in navItems"
                :key="item.key"
                :to="item.to"
                class="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-all duration-200 sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-xs"
                :class="
                  isItemActive(item)
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-line bg-surface text-muted hover:text-ink'
                "
              >
                <span class="font-display text-[11px] font-bold tabular-nums sm:text-xs">{{ item.index }}</span>
                <span class="font-display uppercase tracking-wide">{{ item.shortLabel }}</span>
              </NuxtLink>
            </div>
          </nav>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { Season } from '~/types';
import { SIDEBAR_TIER_GROUPS, tierToGroupKey } from '~/utils/format';

const props = withDefaults(
  defineProps<{
    seasons: Season[];
    seasonId: string;
    allowAllSeasons?: boolean;
    playersCount?: number;
    highlightTier?: string;
  }>(),
  {
    allowAllSeasons: false,
    playersCount: undefined,
    highlightTier: '',
  }
);

const emit = defineEmits<{
  'update:seasonId': [value: string];
}>();

const route = useRoute();
const sidebar = useSidebar();

interface SidebarItem {
  key: string;
  index: string;
  label: string;
  shortLabel: string;
  to: string | { path: string; query: Record<string, string> };
  matchPath: string;
  matchTier?: string;
}

const currentSeason = computed(
  () => props.seasons.find((s) => s.documentId === props.seasonId) || null
);

const seasonStatusText = computed(() => {
  const st = currentSeason.value?.status;
  if (st === 'active') return 'Hoạt động';
  if (st === 'upcoming') return 'Sắp diễn ra';
  if (st === 'ended') return 'Đã kết thúc';
  return 'Tất cả mùa';
});

const seasonStatusClass = computed(() => {
  const st = currentSeason.value?.status;
  if (st === 'active') return 'text-win';
  if (st === 'upcoming') return 'text-accent';
  return 'text-muted';
});

const navItems = computed<SidebarItem[]>(() => {
  const items: SidebarItem[] = [
    {
      key: 'calendar',
      index: '01',
      label: 'Lịch giải đấu',
      shortLabel: 'Lịch giải',
      to: '/calendar',
      matchPath: '/calendar',
    },
    {
      key: 'leaderboard',
      index: '02',
      label: 'Bảng xếp hạng mùa',
      shortLabel: 'Xếp hạng',
      to: '/leaderboard',
      matchPath: '/leaderboard',
    },
  ];

  SIDEBAR_TIER_GROUPS.forEach((group, idx) => {
    items.push({
      key: `tier-${group.key}`,
      index: String(idx + 3).padStart(2, '0'),
      label: group.label,
      shortLabel: group.shortLabel,
      to: {
        path: '/tournaments',
        query: { tier: group.key === 'special' ? 'major' : group.key },
      },
      matchPath: '/tournaments',
      matchTier: group.key,
    });
  });

  return items;
});

function isItemActive(item: SidebarItem): boolean {
  if (item.matchPath === '/calendar') {
    return route.path === '/calendar';
  }
  if (item.matchPath === '/leaderboard') {
    return route.path === '/leaderboard';
  }
  if (!route.path.startsWith('/tournaments')) return false;

  if (props.highlightTier) {
    return tierToGroupKey(props.highlightTier) === item.matchTier;
  }

  if (route.params.id && !props.highlightTier) {
    return false;
  }

  const activeTier = typeof route.query.tier === 'string' ? route.query.tier : '';
  if (!activeTier) return false;
  if (
    activeTier === 'weekly' ||
    activeTier === 'monthly' ||
    activeTier === 'special' ||
    activeTier === 'major' ||
    activeTier === 'fun'
  ) {
    return tierToGroupKey(activeTier) === item.matchTier;
  }
  return false;
}

const activeIndex = computed(() => navItems.value.findIndex((item) => isItemActive(item)));

const listRef = ref<HTMLElement | null>(null);
const itemRefs = ref<Array<HTMLElement | null>>([]);
const indicatorVisible = ref(true);

function setItemRef(idx: number, el: any) {
  itemRefs.value[idx] = el instanceof HTMLElement ? el : null;
}

function updateIndicator() {
  const idx = activeIndex.value;
  if (idx < 0) {
    indicatorVisible.value = false;
    return;
  }
  const el = itemRefs.value[idx];
  if (!el) return;
  sidebar.indicatorTop.value = el.offsetTop;
  sidebar.indicatorHeight.value = el.offsetHeight;
  indicatorVisible.value = true;
}

watch(
  () => [route.fullPath, props.highlightTier, sidebar.isOpen.value],
  async () => {
    await nextTick();
    updateIndicator();
  }
);

let resizeObserver: ResizeObserver | null = null;

onMounted(async () => {
  await nextTick();
  updateIndicator();

  if (typeof ResizeObserver !== 'undefined' && listRef.value) {
    resizeObserver = new ResizeObserver(() => updateIndicator());
    resizeObserver.observe(listRef.value);
  }
  if (document?.fonts?.ready) {
    document.fonts.ready.then(() => updateIndicator());
  }
});

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});
</script>
