<template>
  <aside class="w-full lg:w-[256px] lg:shrink-0">
    <!-- Desktop sticky sidebar -->
    <div class="hidden space-y-6 lg:sticky lg:top-[76px] lg:block">
      <div class="space-y-2">
        <div class="font-display text-xs font-bold uppercase tracking-[0.14em] text-muted">
          Mùa giải
        </div>
        <SeasonSelector
          :model-value="seasonId"
          :seasons="seasons"
          :allow-all="allowAllSeasons"
          @update:model-value="(val) => emit('update:seasonId', val)"
        />
      </div>

      <nav class="space-y-2" aria-label="Mục lục ngạch giải">
        <div class="font-display text-xs font-bold uppercase tracking-[0.14em] text-muted">
          Mục lục / Ngạch giải
        </div>
        <ul class="border-l border-line">
          <li v-for="item in navItems" :key="item.key">
            <NuxtLink
              :to="item.to"
              class="-ml-px flex items-center justify-between gap-2 border-l-2 py-2 pl-3.5 pr-2 text-sm transition-colors duration-150"
              :class="
                isItemActive(item)
                  ? 'border-accent bg-accent/10 font-semibold text-ink'
                  : 'border-transparent text-muted hover:bg-elevated/60 hover:text-ink'
              "
            >
              <span class="flex min-w-0 items-baseline gap-2.5">
                <span
                  class="font-display text-xs font-bold tabular-nums tracking-wider"
                  :class="isItemActive(item) ? 'text-accent' : 'text-muted/80'"
                >
                  {{ item.index }}
                </span>
                <span class="truncate">{{ item.label }}</span>
              </span>
              <span
                v-if="item.count !== null"
                class="shrink-0 font-display text-xs font-semibold tabular-nums text-muted"
              >
                {{ item.count }}
              </span>
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>

    <!-- Mobile compact controls -->
    <div class="space-y-3 lg:hidden">
      <div class="flex items-center gap-3">
        <span class="shrink-0 font-display text-xs font-bold uppercase tracking-[0.12em] text-muted">
          Mùa
        </span>
        <SeasonSelector
          :model-value="seasonId"
          :seasons="seasons"
          :allow-all="allowAllSeasons"
          @update:model-value="(val) => emit('update:seasonId', val)"
        />
      </div>

      <nav class="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6" aria-label="Mục lục ngạch giải">
        <div class="inline-flex min-w-full gap-1.5 border-b border-line pb-2.5">
          <NuxtLink
            v-for="item in navItems"
            :key="item.key"
            :to="item.to"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors duration-150"
            :class="
              isItemActive(item)
                ? 'border-accent bg-accent/10 text-ink'
                : 'border-line bg-surface text-muted hover:text-ink'
            "
          >
            <span
              class="font-display text-xs font-bold tabular-nums"
              :class="isItemActive(item) ? 'text-accent' : 'text-muted/80'"
            >
              {{ item.index }}
            </span>
            <span>{{ item.shortLabel }}</span>
            <span v-if="item.count !== null" class="tabular-nums text-muted">
              {{ item.count }}
            </span>
          </NuxtLink>
        </div>
      </nav>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type { Season, Tournament, TournamentTier } from '~/types';
import { normalizeTier, TOURNAMENT_TIERS } from '~/utils/format';

const props = withDefaults(
  defineProps<{
    seasons: Season[];
    seasonId: string;
    tournaments?: Tournament[];
    allowAllSeasons?: boolean;
  }>(),
  {
    tournaments: () => [],
    allowAllSeasons: false,
  }
);

const emit = defineEmits<{
  'update:seasonId': [value: string];
}>();

const route = useRoute();

interface SidebarItem {
  key: string;
  index: string;
  label: string;
  shortLabel: string;
  to: string | { path: string; query: Record<string, string> };
  count: number | null;
  matchPath: string;
  matchTier?: TournamentTier | '';
}

const tierCounts = computed(() => {
  const counts: Record<TournamentTier, number> = {
    weekly: 0,
    monthly: 0,
    major: 0,
    fun: 0,
  };
  for (const t of props.tournaments) {
    const tier = normalizeTier(t.tier);
    counts[tier] += 1;
  }
  return counts;
});

const navItems = computed<SidebarItem[]>(() => {
  const items: SidebarItem[] = [
    {
      key: 'leaderboard',
      index: '01',
      label: 'Bảng xếp hạng mùa',
      shortLabel: 'Xếp hạng',
      to: '/',
      count: null,
      matchPath: '/',
    },
    {
      key: 'all-tournaments',
      index: '02',
      label: 'Tất cả giải đấu',
      shortLabel: 'Tất cả giải',
      to: '/tournaments',
      count: props.tournaments.length,
      matchPath: '/tournaments',
      matchTier: '',
    },
  ];

  TOURNAMENT_TIERS.forEach((tier, idx) => {
    items.push({
      key: `tier-${tier.value}`,
      index: String(idx + 3).padStart(2, '0'),
      label: tier.label,
      shortLabel: tier.shortLabel,
      to: { path: '/tournaments', query: { tier: tier.value } },
      count: tierCounts.value[tier.value],
      matchPath: '/tournaments',
      matchTier: tier.value,
    });
  });

  return items;
});

function isItemActive(item: SidebarItem): boolean {
  if (item.matchPath === '/') {
    return route.path === '/';
  }
  if (!route.path.startsWith('/tournaments')) return false;
  const activeTier = typeof route.query.tier === 'string' ? route.query.tier : '';
  return activeTier === (item.matchTier || '');
}
</script>
