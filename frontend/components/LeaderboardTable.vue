<template>
  <div class="space-y-4">
    <!-- Toolbar outside table (matches mockup) -->
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative w-full sm:w-80">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Tìm kiếm người chơi..."
          class="mahado-input pl-9"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex items-center rounded-lg border border-line bg-surface p-0.5 text-xs">
          <button
            type="button"
            class="rounded-md px-2.5 py-1 font-semibold transition-colors"
            :class="sortBy === 'points' ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'"
            @click="sortBy = 'points'"
          >
            Điểm
          </button>
          <button
            type="button"
            class="rounded-md px-2.5 py-1 font-semibold transition-colors"
            :class="sortBy === 'wins' ? 'bg-accent/15 text-accent' : 'text-muted hover:text-ink'"
            @click="sortBy = 'wins'"
          >
            Số trận thắng
          </button>
        </div>

        <div class="text-xs font-medium tabular-nums text-muted">
          <template v-if="searchQuery.trim()">
            Hiển thị <strong class="text-ink">{{ filteredEntries.length }}</strong> / {{ entries.length }} người chơi
          </template>
          <template v-else>
            <strong class="text-ink">{{ entries.length }}</strong> người chơi
          </template>
        </div>
      </div>
    </div>

    <!-- Table Card -->
    <div class="mahado-card overflow-hidden">
      <div v-if="loading" class="divide-y divide-line">
        <div v-for="i in 6" :key="i" class="flex items-center gap-4 px-5 py-3.5">
          <div class="h-7 w-7 animate-pulse rounded-full bg-elevated"></div>
          <div class="h-3.5 w-48 animate-pulse rounded bg-elevated"></div>
          <div class="ml-auto h-3.5 w-12 animate-pulse rounded bg-elevated"></div>
        </div>
      </div>

      <div v-else-if="filteredEntries.length === 0" class="px-5 py-14 text-center">
        <p class="text-sm font-medium text-ink">Chưa có dữ liệu xếp hạng phù hợp</p>
        <p class="mt-1 text-xs text-muted">
          Thử chọn mùa giải khác hoặc đổi từ khóa tìm kiếm.
        </p>
      </div>

      <div v-else>
        <!-- Mobile Card View (< sm) -->
        <div class="divide-y divide-line sm:hidden">
          <div
            v-for="entry in filteredEntries"
            :key="`mobile-${entry.player.documentId}`"
            class="cursor-pointer px-3.5 py-3 transition-colors duration-150 hover:bg-elevated/55"
            :class="entry.rank === 1 ? 'dark:bg-gold/10' : ''"
            @click="goToPlayer(entry.player.documentId, $event)"
          >
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex min-w-0 flex-1 items-start gap-2.5">
                <span
                  class="mt-0.5 inline-grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums"
                  :class="rankClass(entry.rank)"
                >
                  {{ entry.rank }}
                </span>

                <div class="min-w-0 flex-1">
                  <NuxtLink
                    :to="`/players/${entry.player.documentId}`"
                    class="block truncate text-sm font-semibold text-ink transition-colors hover:text-accent"
                    @click.stop
                  >
                    <span>{{ entry.player.name }}</span>
                    <span
                      v-if="getDistinctNickname(entry.player.name, entry.player.nickname)"
                      class="font-normal text-muted"
                    >
                      / {{ getDistinctNickname(entry.player.name, entry.player.nickname) }}
                    </span>
                  </NuxtLink>

                  <div
                    v-if="formatMode === 'all' && entry.byFormat"
                    class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-muted"
                  >
                    <template v-for="(fmtKey, fIdx) in visibleFormatKeys(entry)" :key="fmtKey">
                      <span v-if="fIdx > 0" class="text-muted/50">·</span>
                      <span
                        class="inline-flex items-center gap-1"
                        :title="formatsStore.getFormatDisplayName(fmtKey)"
                      >
                        <FormatIcon :format="fmtKey" size="xs" />
                        <span>{{ formatScoreFixed(entry.byFormat[fmtKey]?.points ?? 0) }}</span>
                        <span class="text-muted/80">
                          ({{ entry.byFormat[fmtKey]?.wins ?? 0 }}-{{ entry.byFormat[fmtKey]?.draws ?? 0 }}-{{ entry.byFormat[fmtKey]?.losses ?? 0 }})
                        </span>
                      </span>
                    </template>
                  </div>
                </div>
              </div>

              <div class="shrink-0 text-right">
                <div
                  class="text-sm font-bold tabular-nums"
                  :class="entry.bonus_points > 0 ? 'text-gold' : 'text-ink dark:text-gold'"
                >
                  {{ formatScoreFixed(entry.total_points) }}
                </div>
                <div
                  v-if="entry.bonus_points > 0"
                  class="text-[11px] font-semibold tabular-nums text-gold"
                >
                  (+{{ formatPoints(entry.bonus_points) }} bonus)
                </div>
              </div>
            </div>

            <div class="mt-2.5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-base/60 py-1.5 text-center text-[11px] tabular-nums">
              <div class="px-1.5">
                <span class="text-muted">Giải: </span>
                <strong class="text-ink-soft">{{ entry.tournaments_played }}</strong>
              </div>
              <div class="px-1.5 font-semibold">
                <span class="text-win">{{ entry.wins }}</span>
                <span class="mx-0.5 text-muted/60">–</span>
                <span class="text-draw">{{ entry.draws }}</span>
                <span class="mx-0.5 text-muted/60">–</span>
                <span class="text-loss">{{ entry.losses }}</span>
              </div>
              <div class="px-1.5">
                <span class="text-muted">Win: </span>
                <strong class="text-ink-soft">{{ entry.win_rate.toFixed(2) }}%</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop / Tablet Table (>= sm) -->
        <div class="hidden overflow-x-auto sm:block">
          <table class="w-full sm:min-w-[660px] text-sm">
          <thead>
            <tr class="border-b border-line bg-sidebar/60 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
              <th class="w-16 py-3 pl-5 pr-2">#</th>
              <th class="py-3 pr-4">Người chơi</th>
              <th class="hidden py-3 px-3 text-center sm:table-cell">Giải</th>
              <th class="hidden py-3 px-4 text-center md:table-cell">T–H–B</th>
              <th class="hidden py-3 px-4 lg:table-cell">Tỉ lệ thắng</th>
              <th class="hidden py-3 px-4 xl:table-cell">Theo giải</th>
              <th class="py-3 pl-3 pr-5 text-right">Điểm</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="entry in filteredEntries"
              :key="entry.player.documentId"
              class="cursor-pointer transition-colors duration-150 hover:bg-elevated/55"
              :class="entry.rank === 1 ? 'dark:bg-gold/10' : ''"
              @click="goToPlayer(entry.player.documentId, $event)"
            >
              <td class="py-3.5 pl-5 pr-2">
                <span
                  class="inline-grid h-7 w-7 place-items-center rounded-full text-xs font-bold tabular-nums"
                  :class="rankClass(entry.rank)"
                >
                  {{ entry.rank }}
                </span>
              </td>

              <td class="py-3.5 pr-4">
                <NuxtLink
                  :to="`/players/${entry.player.documentId}`"
                  class="block max-w-[180px] truncate font-semibold text-ink transition-colors hover:text-accent sm:max-w-none"
                  @click.stop
                >
                  <span>{{ entry.player.name }}</span>
                  <span
                    v-if="getDistinctNickname(entry.player.name, entry.player.nickname)"
                    class="font-normal text-muted"
                  >
                    / {{ getDistinctNickname(entry.player.name, entry.player.nickname) }}
                  </span>
                </NuxtLink>
                <div
                  v-if="formatMode === 'all' && entry.byFormat"
                  class="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] tabular-nums text-muted"
                >
                  <template v-for="(fmtKey, fIdx) in visibleFormatKeys(entry)" :key="fmtKey">
                    <span v-if="fIdx > 0" class="text-muted/50">·</span>
                    <span
                      class="inline-flex items-center gap-1"
                      :title="formatsStore.getFormatDisplayName(fmtKey)"
                    >
                      <FormatIcon :format="fmtKey" size="xs" />
                      <span>{{ formatScoreFixed(entry.byFormat[fmtKey]?.points ?? 0) }}</span>
                      <span class="text-muted/80">
                        ({{ entry.byFormat[fmtKey]?.wins ?? 0 }}-{{ entry.byFormat[fmtKey]?.draws ?? 0 }}-{{ entry.byFormat[fmtKey]?.losses ?? 0 }})
                      </span>
                    </span>
                  </template>
                </div>
              </td>

              <td class="hidden py-3.5 px-3 text-center tabular-nums text-ink-soft sm:table-cell">
                {{ entry.tournaments_played }}
              </td>

              <td class="hidden py-3.5 px-4 text-center font-semibold tabular-nums md:table-cell">
                <span class="text-win">{{ entry.wins }}</span>
                <span class="mx-1 text-muted/60">–</span>
                <span class="text-draw">{{ entry.draws }}</span>
                <span class="mx-1 text-muted/60">–</span>
                <span class="text-loss">{{ entry.losses }}</span>
              </td>

              <td class="hidden py-3.5 px-4 lg:table-cell">
                <div class="flex items-center gap-3">
                  <div class="h-1.5 w-24 overflow-hidden rounded-full bg-elevated">
                    <div
                      class="h-full rounded-full bg-accent transition-all duration-200"
                      :style="{ width: `${Math.min(100, Math.max(0, entry.win_rate))}%` }"
                    ></div>
                  </div>
                  <span class="w-14 text-xs font-medium tabular-nums text-ink-soft">
                    {{ entry.win_rate.toFixed(2) }}%
                  </span>
                </div>
              </td>

              <td class="hidden py-3.5 px-4 xl:table-cell">
                <div class="flex flex-wrap gap-1.5">
                  <NuxtLink
                    v-for="(t, tIdx) in entry.tournaments"
                    :key="t.tournament_document_id"
                    :to="`/tournaments/${t.tournament_document_id}`"
                    class="inline-flex items-center gap-1 rounded-full border border-line bg-base px-2.5 py-0.5 text-xs tabular-nums text-ink-soft transition-colors hover:border-accent hover:text-ink"
                    :title="`${t.tournament_name} (${formatLabel(t.tournament_format)}): ${formatPoints(t.base_points)} điểm${t.bonus_points > 0 ? ` + ${formatPoints(t.bonus_points)} bonus` : ''}`"
                    @click.stop
                  >
                    <FormatIcon
                      v-if="formatMode === 'all'"
                      :format="t.tournament_format"
                      size="xs"
                    />
                    <span>G{{ tIdx + 1 }}:</span>
                    <span class="font-semibold text-accent">{{ formatPoints(t.points) }}</span>
                  </NuxtLink>
                </div>
              </td>

              <td class="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                <span
                  class="text-sm font-bold tabular-nums"
                  :class="entry.bonus_points > 0 ? 'text-gold' : 'text-ink dark:text-gold'"
                >
                  {{ formatScoreFixed(entry.total_points) }}
                </span>
                <span
                  v-if="entry.bonus_points > 0"
                  class="ml-1 text-xs font-semibold tabular-nums text-gold"
                >
                  (+{{ formatPoints(entry.bonus_points) }} bonus)
                </span>
              </td>
            </tr>
          </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import type { LeaderboardEntry, TournamentFormatFilter } from '~/types';
import { useFormatsStore } from '~/stores/formats';
import {
  formatLabel,
  formatPoints,
  formatScoreFixed,
  getDistinctNickname,
} from '~/utils/format';

const formatsStore = useFormatsStore();

function visibleFormatKeys(entry: LeaderboardEntry): string[] {
  const keys = new Set<string>();
  for (const f of formatsStore.activeFormats) {
    keys.add(f.slug);
  }
  if (entry.byFormat) {
    for (const [k, st] of Object.entries(entry.byFormat)) {
      if ((st?.tournaments_count ?? 0) > 0) keys.add(k);
    }
  }
  return Array.from(keys);
}

const props = withDefaults(
  defineProps<{
    entries: LeaderboardEntry[];
    loading?: boolean;
    formatMode?: TournamentFormatFilter;
  }>(),
  {
    loading: false,
    formatMode: 'all',
  }
);

const searchQuery = ref('');
const sortBy = ref<'points' | 'wins'>('points');

function goToPlayer(documentId: string, event?: MouseEvent) {
  if (event && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) {
    return;
  }
  navigateTo(`/players/${documentId}`);
}

const filteredEntries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const base = !q
    ? [...props.entries]
    : props.entries.filter(
        (e) =>
          e.player.name.toLowerCase().includes(q) ||
          (e.player.nickname || '').toLowerCase().includes(q) ||
          (e.player.challonge_username || '').toLowerCase().includes(q)
      );

  if (sortBy.value === 'wins') {
    base.sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.total_points !== a.total_points) return b.total_points - a.total_points;
      return b.win_rate - a.win_rate;
    });
  }
  return base;
});

function rankClass(rank: number) {
  if (rank === 1) return 'bg-gold text-white dark:text-zinc-950';
  if (rank === 2) return 'bg-silver text-zinc-950';
  if (rank === 3) return 'bg-bronze text-white';
  return 'bg-elevated text-muted';
}
</script>
