<template>
  <div class="mahado-card overflow-hidden">
    <!-- Toolbar -->
    <div
      class="flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="relative w-full sm:max-w-xs">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Tìm người chơi hoặc biệt danh..."
          class="mahado-input pl-9"
        />
      </div>

      <div class="flex items-center gap-2 self-start sm:self-auto">
        <span class="text-xs font-medium text-muted">Sắp xếp</span>
        <div class="mahado-segment">
          <button
            v-for="opt in sortOptions"
            :key="opt.value"
            type="button"
            class="mahado-segment-item"
            :class="{ 'mahado-segment-item-active': sortBy === opt.value }"
            @click="sortBy = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>
    </div>

    <!-- Loading skeleton -->
    <div v-if="loading" class="divide-y divide-line">
      <div v-for="i in 6" :key="i" class="flex items-center gap-4 px-4 py-3.5">
        <div class="h-6 w-6 animate-pulse rounded-md bg-elevated"></div>
        <div class="h-9 w-9 animate-pulse rounded-full bg-elevated"></div>
        <div class="h-3.5 w-44 animate-pulse rounded bg-elevated"></div>
        <div class="ml-auto h-3.5 w-12 animate-pulse rounded bg-elevated"></div>
      </div>
    </div>

    <!-- Empty -->
    <div v-else-if="filteredEntries.length === 0" class="px-4 py-14 text-center">
      <p class="text-sm font-medium text-ink">Chưa có dữ liệu xếp hạng phù hợp</p>
      <p class="mt-1 text-xs text-muted">
        Thử chọn mùa giải khác hoặc đổi từ khóa tìm kiếm.
      </p>
    </div>

    <!-- Table -->
    <div v-else class="overflow-x-auto">
      <table class="w-full min-w-[600px] text-sm">
        <thead>
          <tr class="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
            <th class="w-14 py-3 pl-4">Hạng</th>
            <th class="py-3 pr-3">Người chơi</th>
            <th class="hidden py-3 text-right sm:table-cell">Số giải</th>
            <th class="hidden py-3 pl-6 text-right md:table-cell">W–D–L</th>
            <th class="hidden py-3 pl-8 lg:table-cell">Tỉ lệ thắng</th>
            <th class="hidden py-3 pl-6 xl:table-cell">Theo giải</th>
            <th class="py-3 pr-4 text-right">Tổng điểm</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr
            v-for="entry in filteredEntries"
            :key="entry.player.documentId"
            class="cursor-pointer transition-colors duration-150 hover:bg-elevated/70"
            @click="goToPlayer(entry.player.documentId)"
          >
            <td class="py-3.5 pl-4">
              <span
                class="inline-grid h-7 w-7 place-items-center rounded-md font-display text-sm font-bold tabular-nums"
                :class="rankClass(entry.rank)"
              >
                {{ entry.rank }}
              </span>
            </td>

            <td class="py-3.5 pr-3">
              <div class="flex items-center gap-3">
                <img
                  v-if="getAvatar(entry.player.avatar_url)"
                  :src="getAvatar(entry.player.avatar_url)!"
                  :alt="entry.player.name"
                  class="h-9 w-9 shrink-0 rounded-full border border-line object-cover"
                />
                <span
                  v-else
                  class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-elevated text-xs font-semibold text-ink-soft"
                >
                  {{ getInitials(entry.player.name) }}
                </span>
                <div class="min-w-0">
                  <div class="truncate font-semibold text-ink">
                    {{ entry.player.name }}
                  </div>
                  <div v-if="entry.player.nickname || entry.player.challonge_username" class="truncate text-xs text-muted">
                    <span v-if="entry.player.nickname">{{ entry.player.nickname }}</span>
                    <span v-else>@{{ entry.player.challonge_username }}</span>
                  </div>
                </div>
              </div>
            </td>

            <td class="hidden py-3.5 text-right tabular-nums text-ink-soft sm:table-cell">
              {{ entry.tournaments_played }}
            </td>

            <td class="hidden py-3.5 pl-6 text-right text-xs font-medium tabular-nums md:table-cell">
              <span class="text-win">{{ entry.wins }}</span>
              <span class="mx-1 text-muted/60">–</span>
              <span class="text-draw">{{ entry.draws }}</span>
              <span class="mx-1 text-muted/60">–</span>
              <span class="text-loss">{{ entry.losses }}</span>
            </td>

            <td class="hidden py-3.5 pl-8 lg:table-cell">
              <div class="flex items-center gap-2.5">
                <div class="h-1.5 w-20 overflow-hidden rounded-full bg-elevated">
                  <div
                    class="h-full rounded-full bg-accent transition-all duration-200"
                    :style="{ width: `${Math.min(100, Math.max(0, entry.win_rate))}%` }"
                  ></div>
                </div>
                <span class="w-12 text-xs tabular-nums text-ink-soft">{{ entry.win_rate }}%</span>
              </div>
            </td>

            <td class="hidden py-3.5 pl-6 xl:table-cell">
              <div class="flex flex-wrap gap-1.5">
                <NuxtLink
                  v-for="t in entry.tournaments"
                  :key="t.tournament_document_id"
                  :to="`/tournaments/${t.tournament_document_id}`"
                  class="rounded border border-line bg-base px-1.5 py-0.5 text-[11px] tabular-nums text-muted transition-colors hover:border-accent hover:text-ink"
                  :title="`${t.tournament_name}: ${formatPoints(t.base_points)} điểm${t.bonus_points > 0 ? ` + ${formatPoints(t.bonus_points)} bonus` : ''}`"
                  @click.stop
                >
                  {{ shortName(t.tournament_name) }} · {{ formatPoints(t.points) }}
                </NuxtLink>
              </div>
            </td>

            <td class="py-3.5 pr-4 text-right whitespace-nowrap">
              <div
                class="font-display text-xl font-bold leading-none tabular-nums"
                :class="entry.rank === 1 ? 'text-gold' : 'text-ink'"
              >
                {{ formatPoints(entry.total_points) }}
              </div>
              <div v-if="entry.bonus_points > 0" class="mt-0.5 text-[11px] tabular-nums text-accent">
                +{{ formatPoints(entry.bonus_points) }} bonus
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Search } from 'lucide-vue-next';
import type { LeaderboardEntry } from '~/types';
import { formatPoints, getInitials } from '~/utils/format';

const props = defineProps<{
  entries: LeaderboardEntry[];
  loading?: boolean;
}>();

const api = useApi();
const searchQuery = ref('');
const sortBy = ref<'points' | 'wins'>('points');

const sortOptions = [
  { value: 'points' as const, label: 'Điểm' },
  { value: 'wins' as const, label: 'Số trận thắng' },
];

function getAvatar(url?: string | null) {
  return api.getMediaUrl(url);
}

function goToPlayer(documentId: string) {
  navigateTo(`/players/${documentId}`);
}

const filteredEntries = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const list = props.entries.filter((e) => {
    if (!q) return true;
    return (
      e.player.name.toLowerCase().includes(q) ||
      (e.player.nickname || '').toLowerCase().includes(q) ||
      (e.player.challonge_username || '').toLowerCase().includes(q)
    );
  });

  if (sortBy.value === 'wins') {
    return [...list].sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.total_points - a.total_points;
    });
  }
  return list;
});

function rankClass(rank: number) {
  if (rank === 1) return 'bg-gold/15 text-gold border border-gold/40';
  if (rank === 2) return 'bg-silver/15 text-silver border border-silver/40';
  if (rank === 3) return 'bg-bronze/15 text-bronze border border-bronze/40';
  return 'text-muted';
}

function shortName(name: string) {
  const hashIdx = name.indexOf('#');
  if (hashIdx !== -1) return name.slice(hashIdx).split(' ')[0];
  return name.length > 12 ? `${name.slice(0, 12)}…` : name;
}
</script>
