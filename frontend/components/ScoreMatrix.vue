<template>
  <div class="mahado-card overflow-hidden">
    <!-- Read-only Tournament Matrix (Mockup 3) -->
    <template v-if="!editable">
      <div class="border-b border-line bg-sidebar/60 px-3.5 py-3 sm:px-5">
        <h2 class="font-display text-base font-bold uppercase tracking-wider text-ink">
          Bảng điểm chi tiết theo round
        </h2>
      </div>

      <div v-if="rows.length === 0" class="px-4 py-14 text-center text-sm text-muted sm:px-5">
        Chưa có dữ liệu điểm cho giải đấu này.
      </div>
      <template v-else>
        <!-- Mobile Standings Cards (< sm) -->
        <div class="divide-y divide-line sm:hidden">
          <div v-for="(row, idx) in rows" :key="`mob-${row.player.documentId}`" class="space-y-2.5 p-3.5">
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 flex-1 items-start gap-2.5">
                <span class="shrink-0 pt-0.5 text-xs font-semibold tabular-nums text-muted">
                  #{{ idx + 1 }}
                </span>
                <NuxtLink
                  :to="`/players/${row.player.documentId}`"
                  class="min-w-0 flex-1 break-words font-semibold text-ink transition-colors hover:text-accent"
                >
                  {{ row.player.name }}
                  <span
                    v-if="getDistinctNickname(row.player.name, row.player.nickname)"
                    class="font-normal text-muted"
                  >
                    / {{ getDistinctNickname(row.player.name, row.player.nickname) }}
                  </span>
                </NuxtLink>
              </div>

              <div class="shrink-0 text-right">
                <div class="font-bold tabular-nums text-gold">
                  {{ formatScoreFixed(row.grandTotal) }}
                </div>
                <div
                  v-if="showBonusColumn && row.bonus > 0"
                  class="text-[11px] font-medium tabular-nums text-ink-soft"
                >
                  +{{ formatScoreFixed(row.bonus) }} bonus
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-1.5">
              <template v-for="r in roundNumbers" :key="`mob-${row.player.documentId}-r-${r}`">
                <span
                  v-if="row.byRound[r]"
                  class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold tabular-nums"
                  :class="resultPillClass(row.byRound[r].result)"
                  :title="row.byRound[r].opponent_name ? `vs ${row.byRound[r].opponent_name}` : row.byRound[r].note || ''"
                >
                  <span class="opacity-80">
                    R{{ r }}<template v-if="tournamentStatus === 'ongoing' && r === roundNumbers[roundNumbers.length - 1]">*</template>:
                  </span>
                  <span>{{ formatScoreFixed(row.byRound[r].points) }} {{ resultLabel(row.byRound[r].result) }}</span>
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 rounded-md border border-line bg-base/60 px-2 py-1 text-[11px] tabular-nums text-muted/75"
                >
                  R{{ r }}: —
                </span>
              </template>
            </div>
          </div>
        </div>

        <!-- Desktop / Tablet Sticky Table (>= sm) -->
        <div class="hidden overflow-x-auto sm:block">
          <table class="w-full min-w-[640px] text-sm">
            <thead>
              <tr class="border-b border-line bg-sidebar/40 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th class="sticky left-0 z-10 w-12 min-w-[48px] max-w-[48px] bg-surface py-3 pl-5 pr-2">#</th>
                <th class="sticky left-12 z-10 min-w-[190px] bg-surface py-3 pr-4">Người chơi</th>
                <th v-for="r in roundNumbers" :key="r" class="px-2 py-3 text-center whitespace-nowrap">
                  <template v-if="tournamentStatus === 'ongoing' && r === roundNumbers[roundNumbers.length - 1]">
                    R{{ r }} (Đang đấu)
                  </template>
                  <template v-else>R{{ r }}</template>
                </th>
                <th v-if="showBonusColumn" class="px-3 py-3 text-center whitespace-nowrap">Bonus</th>
                <th class="py-3 pl-3 pr-5 text-right whitespace-nowrap">Tổng điểm</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr
                v-for="(row, idx) in rows"
                :key="row.player.documentId"
                class="group transition-colors duration-150 hover:bg-elevated"
              >
                <td class="sticky left-0 z-10 w-12 min-w-[48px] max-w-[48px] bg-surface py-3.5 pl-5 pr-2 text-xs font-medium tabular-nums text-muted transition-colors duration-150 group-hover:bg-elevated">
                  {{ idx + 1 }}
                </td>
                <td class="sticky left-12 z-10 bg-surface py-3.5 pr-4 transition-colors duration-150 group-hover:bg-elevated">
                  <NuxtLink
                    :to="`/players/${row.player.documentId}`"
                    class="block truncate font-semibold text-ink transition-colors hover:text-accent"
                  >
                    {{ row.player.name }}
                    <span
                      v-if="getDistinctNickname(row.player.name, row.player.nickname)"
                      class="font-normal text-muted"
                    >
                      / {{ getDistinctNickname(row.player.name, row.player.nickname) }}
                    </span>
                  </NuxtLink>
                </td>
                <td v-for="r in roundNumbers" :key="r" class="px-2 py-3 text-center">
                  <span
                    v-if="row.byRound[r]"
                    class="inline-flex h-7 min-w-[3.75rem] items-center justify-center rounded-md border px-2.5 text-xs font-semibold tabular-nums whitespace-nowrap"
                    :class="resultPillClass(row.byRound[r].result)"
                    :title="row.byRound[r].opponent_name ? `vs ${row.byRound[r].opponent_name}` : row.byRound[r].note || ''"
                  >
                    {{ formatScoreFixed(row.byRound[r].points) }} {{ resultLabel(row.byRound[r].result) }}
                  </span>
                  <span v-else class="text-xs text-muted/75">—</span>
                </td>
                <td v-if="showBonusColumn" class="px-3 py-3.5 text-center text-xs font-medium tabular-nums whitespace-nowrap">
                  <span v-if="row.bonus > 0" class="text-ink-soft">+{{ formatScoreFixed(row.bonus) }}</span>
                  <span v-else class="text-muted">--</span>
                </td>
                <td class="py-3.5 pl-3 pr-5 text-right font-bold tabular-nums text-gold whitespace-nowrap">
                  {{ formatScoreFixed(row.grandTotal) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>

    <!-- Editable Admin Matrix -->
    <template v-else>
      <div class="flex flex-col gap-3 border-b border-line p-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <div class="flex flex-wrap items-center gap-1">
          <button
            type="button"
            class="mahado-segment-item"
            :class="{ 'mahado-segment-item-active': viewRound === 'all' }"
            @click="viewRound = 'all'"
          >
            Tất cả
          </button>
          <button
            v-for="r in editRoundNumbers"
            :key="r"
            type="button"
            class="mahado-segment-item tabular-nums"
            :class="{ 'mahado-segment-item-active': viewRound === r }"
            @click="viewRound = r"
          >
            R{{ r }}
          </button>
          <button
            type="button"
            class="mahado-segment-item inline-flex items-center gap-1 border border-dashed border-line-strong"
            @click="addRound"
          >
            <Plus class="h-3.5 w-3.5" />
            Round
          </button>
        </div>

        <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-52">
            <Search
              class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            />
            <input
              v-model="playerSearch"
              type="text"
              placeholder="Tìm người chơi…"
              class="mahado-input w-full py-1.5 pl-8 text-xs"
            />
          </div>

          <button
            type="button"
            class="mahado-btn-primary w-full justify-center sm:w-auto"
            :disabled="saving || players.length === 0"
            @click="emitSave"
          >
            <Save class="h-4 w-4" />
            {{ saving ? 'Đang lưu…' : 'Lưu hàng loạt' }}
          </button>
        </div>
      </div>

      <div v-if="players.length === 0" class="px-4 py-14 text-center text-sm text-muted">
        Chưa có người chơi. Thêm người chơi ở tab "Người chơi" trước.
      </div>
      <div v-else-if="filteredPlayers.length === 0" class="px-4 py-12 text-center text-sm text-muted">
        Không tìm thấy người chơi khớp "{{ playerSearch }}".
      </div>

      <!-- Single round detailed editor -->
      <template v-else-if="viewRound !== 'all'">
        <!-- Mobile Single-Round Cards (< md) -->
        <div class="divide-y divide-line md:hidden">
          <div
            v-for="player in filteredPlayers"
            :key="`mob-single-${player.documentId}`"
            class="space-y-3 p-3.5"
          >
            <div class="min-w-0">
              <div class="break-words font-medium text-ink">{{ player.name }}</div>
              <div
                v-if="getDistinctNickname(player.name, player.nickname)"
                class="break-words text-xs text-muted"
              >
                {{ getDistinctNickname(player.name, player.nickname) }}
              </div>
            </div>

            <div>
              <div class="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Kết quả · Round {{ viewRound }}
              </div>
              <div class="mahado-segment flex w-full flex-wrap">
                <button
                  v-for="opt in resultOptions"
                  :key="opt.value"
                  type="button"
                  class="min-w-[52px] flex-1 rounded-md px-2 py-1.5 text-center text-xs font-semibold transition-colors"
                  :class="
                    getDraft(player.documentId, viewRound).result === opt.value
                      ? opt.activeClass
                      : 'text-muted hover:text-ink'
                  "
                  @click="setResult(player.documentId, viewRound, opt.value)"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-2 min-[380px]:grid-cols-[96px_1fr]">
              <div>
                <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Điểm
                </label>
                <input
                  v-model.number="getDraft(player.documentId, viewRound).points"
                  type="number"
                  step="0.25"
                  class="mahado-input py-1.5 text-center font-semibold tabular-nums"
                  @input="markDirty(player.documentId, viewRound)"
                />
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Đối thủ
                </label>
                <input
                  v-model="getDraft(player.documentId, viewRound).opponent_name"
                  type="text"
                  placeholder="Tên đối thủ"
                  class="mahado-input py-1.5"
                  @input="markDirty(player.documentId, viewRound)"
                />
              </div>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted">
                Ghi chú
              </label>
              <input
                v-model="getDraft(player.documentId, viewRound).note"
                type="text"
                placeholder="Tùy chọn"
                class="mahado-input py-1.5"
                @input="markDirty(player.documentId, viewRound)"
              />
            </div>
          </div>
        </div>

        <!-- Desktop Single-Round Table (>= md) -->
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[680px] text-sm">
            <thead>
              <tr class="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th class="py-3 pl-4 pr-3">Người chơi</th>
                <th class="px-3 py-3">Kết quả · Round {{ viewRound }}</th>
                <th class="w-28 px-3 py-3">Điểm</th>
                <th class="px-3 py-3">Đối thủ</th>
                <th class="py-3 pl-3 pr-4">Ghi chú</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="player in filteredPlayers" :key="player.documentId">
                <td class="py-2.5 pl-4 pr-3">
                  <div class="font-medium text-ink">{{ player.name }}</div>
                  <div
                    v-if="getDistinctNickname(player.name, player.nickname)"
                    class="text-xs text-muted"
                  >
                    {{ getDistinctNickname(player.name, player.nickname) }}
                  </div>
                </td>
                <td class="px-3 py-2.5">
                  <div class="mahado-segment">
                    <button
                      v-for="opt in resultOptions"
                      :key="opt.value"
                      type="button"
                      class="rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
                      :class="
                        getDraft(player.documentId, viewRound).result === opt.value
                          ? opt.activeClass
                          : 'text-muted hover:text-ink'
                      "
                      @click="setResult(player.documentId, viewRound, opt.value)"
                    >
                      {{ opt.label }}
                    </button>
                  </div>
                </td>
                <td class="px-3 py-2.5">
                  <input
                    v-model.number="getDraft(player.documentId, viewRound).points"
                    type="number"
                    step="0.25"
                    class="mahado-input py-1.5 text-center font-semibold tabular-nums"
                    @input="markDirty(player.documentId, viewRound)"
                  />
                </td>
                <td class="px-3 py-2.5">
                  <input
                    v-model="getDraft(player.documentId, viewRound).opponent_name"
                    type="text"
                    placeholder="Tên đối thủ"
                    class="mahado-input py-1.5"
                    @input="markDirty(player.documentId, viewRound)"
                  />
                </td>
                <td class="py-2.5 pl-3 pr-4">
                  <input
                    v-model="getDraft(player.documentId, viewRound).note"
                    type="text"
                    placeholder="Tùy chọn"
                    class="mahado-input py-1.5"
                    @input="markDirty(player.documentId, viewRound)"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <!-- Full grid editor -->
      <template v-else>
        <!-- Mobile Multi-Round Cards (< md) -->
        <div class="divide-y divide-line md:hidden">
          <div
            v-for="player in filteredPlayers"
            :key="`mob-grid-${player.documentId}`"
            class="space-y-3 p-3.5"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="break-words font-medium text-ink">{{ player.name }}</div>
                <div
                  v-if="getDistinctNickname(player.name, player.nickname)"
                  class="break-words text-xs text-muted"
                >
                  {{ getDistinctNickname(player.name, player.nickname) }}
                </div>
              </div>
              <div class="shrink-0 text-right">
                <div class="text-[10px] font-semibold uppercase tracking-wider text-muted">Tổng</div>
                <div class="font-bold tabular-nums text-gold">
                  {{ formatScoreFixed(playerDraftTotal(player.documentId)) }}
                </div>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
              <div
                v-for="r in editRoundNumbers"
                :key="`mob-grid-${player.documentId}-r-${r}`"
                class="space-y-1.5 rounded-lg border border-line bg-base/60 p-2"
              >
                <div class="text-[11px] font-semibold uppercase tracking-wider tabular-nums text-muted">
                  Round {{ r }}
                </div>
                <select
                  :value="getDraft(player.documentId, r).result || ''"
                  class="w-full cursor-pointer rounded-md border px-2 py-1 text-xs font-semibold outline-none transition-colors"
                  :class="selectResultClass(getDraft(player.documentId, r).result)"
                  @change="(e) => onGridResultChange(player.documentId, r, e)"
                >
                  <option value="">—</option>
                  <option value="win">Win</option>
                  <option value="draw">Draw</option>
                  <option value="loss">Loss</option>
                  <option value="bye">Bye</option>
                </select>
                <input
                  v-model.number="getDraft(player.documentId, r).points"
                  type="number"
                  step="0.25"
                  placeholder="0"
                  class="w-full rounded-md border border-line bg-surface px-2 py-1 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-accent"
                  @input="markDirty(player.documentId, r)"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Desktop Full Grid Table (>= md) -->
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[700px] text-sm">
            <thead>
              <tr class="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                <th class="sticky left-0 z-10 min-w-[170px] bg-surface py-3 pl-4 pr-3">Người chơi</th>
                <th v-for="r in editRoundNumbers" :key="r" class="min-w-[114px] px-1.5 py-3 text-center">
                  Round {{ r }}
                </th>
                <th class="py-3 pl-3 pr-4 text-right">Tổng</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="player in filteredPlayers" :key="player.documentId">
                <td class="sticky left-0 z-10 bg-surface py-2.5 pl-4 pr-3">
                  <div class="font-medium text-ink">{{ player.name }}</div>
                  <div
                    v-if="getDistinctNickname(player.name, player.nickname)"
                    class="text-xs text-muted"
                  >
                    {{ getDistinctNickname(player.name, player.nickname) }}
                  </div>
                </td>
                <td v-for="r in editRoundNumbers" :key="r" class="px-1.5 py-2 align-middle">
                  <div class="flex flex-col gap-1">
                    <select
                      :value="getDraft(player.documentId, r).result || ''"
                      class="w-full cursor-pointer rounded-md border px-2 py-1 text-xs font-semibold outline-none transition-colors"
                      :class="selectResultClass(getDraft(player.documentId, r).result)"
                      @change="(e) => onGridResultChange(player.documentId, r, e)"
                    >
                      <option value="">—</option>
                      <option value="win">Win</option>
                      <option value="draw">Draw</option>
                      <option value="loss">Loss</option>
                      <option value="bye">Bye</option>
                    </select>
                    <input
                      v-model.number="getDraft(player.documentId, r).points"
                      type="number"
                      step="0.25"
                      placeholder="0"
                      class="w-full rounded-md border border-line bg-base px-2 py-1 text-center text-xs font-semibold tabular-nums text-ink outline-none focus:border-accent"
                      @input="markDirty(player.documentId, r)"
                    />
                  </div>
                </td>
                <td class="py-2.5 pl-3 pr-4 text-right font-bold tabular-nums text-gold">
                  {{ formatScoreFixed(playerDraftTotal(player.documentId)) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { Plus, Save, Search } from 'lucide-vue-next';
import type {
  MatchResult,
  Player,
  RoundScore,
  ScoringRule,
  TournamentStatus,
} from '~/types';
import {
  defaultPointsForResult,
  formatScoreFixed,
  getDistinctNickname,
  resultLabel,
} from '~/utils/format';

interface DraftCell {
  result: MatchResult | '';
  points: number;
  opponent_name: string;
  note: string;
  dirty: boolean;
}

const props = withDefaults(
  defineProps<{
    scores: RoundScore[];
    totalRounds?: number;
    players?: Player[];
    scoringRule?: Partial<ScoringRule> | null;
    tournamentStatus?: TournamentStatus;
    editable?: boolean;
    saving?: boolean;
  }>(),
  {
    totalRounds: 0,
    players: () => [],
    scoringRule: null,
    tournamentStatus: undefined,
    editable: false,
    saving: false,
  }
);

const emit = defineEmits<{
  save: [
    payload: Array<{
      playerId: string;
      round_number: number;
      result: MatchResult | null;
      points: number;
      opponent_name: string | null;
      note: string | null;
    }>,
  ];
}>();

const resultOptions: Array<{ value: MatchResult | ''; label: string; activeClass: string }> = [
  { value: '', label: '—', activeClass: 'bg-elevated text-ink' },
  { value: 'win', label: 'Win', activeClass: 'bg-win/15 text-win' },
  { value: 'draw', label: 'Draw', activeClass: 'bg-draw/15 text-draw' },
  { value: 'loss', label: 'Loss', activeClass: 'bg-loss/15 text-loss' },
  { value: 'bye', label: 'Bye', activeClass: 'bg-accent/15 text-accent' },
];

const showBonusColumn = computed(() => {
  return (
    Number(props.scoringRule?.top4_bonus || 0) > 0 ||
    Number(props.scoringRule?.top8_bonus || 0) > 0
  );
});

const roundNumbers = computed(() => {
  const maxFromScores = props.scores.reduce(
    (max, s) => Math.max(max, s.round_number || 0),
    0
  );
  const count = Math.max(props.totalRounds || 0, maxFromScores);
  return Array.from({ length: count }, (_, i) => i + 1);
});

const rows = computed(() => {
  const map = new Map<
    string,
    {
      player: Player;
      byRound: Record<number, RoundScore>;
      wins: number;
      draws: number;
      losses: number;
      byes: number;
      total: number;
    }
  >();

  for (const s of props.scores) {
    if (!s.player?.documentId) continue;
    const pid = s.player.documentId;
    if (!map.has(pid)) {
      map.set(pid, {
        player: s.player,
        byRound: {},
        wins: 0,
        draws: 0,
        losses: 0,
        byes: 0,
        total: 0,
      });
    }
    const row = map.get(pid)!;
    row.byRound[s.round_number] = s;
    row.total = Math.round((row.total + Number(s.points || 0)) * 100) / 100;
    if (s.result === 'win') row.wins += 1;
    else if (s.result === 'draw') row.draws += 1;
    else if (s.result === 'bye') row.byes += 1;
    else row.losses += 1;
  }

  const sorted = Array.from(map.values()).sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.player.name.localeCompare(b.player.name);
  });

  const top4Bonus = Number(props.scoringRule?.top4_bonus || 0);
  const top8Bonus = Number(props.scoringRule?.top8_bonus || 0);

  return sorted.map((row, idx) => {
    const placement = idx + 1;
    let bonus = 0;
    if (props.tournamentStatus === 'completed') {
      if (placement <= 4 && top4Bonus > 0) bonus = top4Bonus;
      else if (placement <= 8 && top8Bonus > 0) bonus = top8Bonus;
    }

    const grandTotal = Math.round((row.total + bonus) * 100) / 100;

    return {
      ...row,
      bonus: Math.round(bonus * 100) / 100,
      grandTotal,
    };
  });
});

const playerSearch = ref('');
const filteredPlayers = computed(() => {
  const q = playerSearch.value.trim().toLowerCase();
  if (!q) return props.players;
  return props.players.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      (p.nickname || '').toLowerCase().includes(q) ||
      (p.challonge_username || '').toLowerCase().includes(q)
  );
});

const extraRounds = ref(0);
const viewRound = ref<'all' | number>('all');
const drafts = reactive<Record<string, DraftCell>>({});

const editRoundNumbers = computed(() => {
  const maxFromScores = props.scores.reduce(
    (max, s) => Math.max(max, s.round_number || 0),
    0
  );
  const count = Math.max(1, props.totalRounds || 0, maxFromScores, extraRounds.value);
  return Array.from({ length: count }, (_, i) => i + 1);
});

function cellKey(playerId: string, round: number) {
  return `${playerId}:${round}`;
}

function hydrateDrafts() {
  for (const key of Object.keys(drafts)) {
    delete drafts[key];
  }
  for (const s of props.scores) {
    if (!s.player?.documentId) continue;
    drafts[cellKey(s.player.documentId, s.round_number)] = {
      result: s.result,
      points: Number(s.points || 0),
      opponent_name: s.opponent_name || '',
      note: s.note || '',
      dirty: false,
    };
  }
}

watch(
  () => [props.scores, props.players],
  () => {
    if (props.editable) hydrateDrafts();
  },
  { immediate: true, deep: true }
);

function getDraft(playerId: string, round: number): DraftCell {
  const k = cellKey(playerId, round);
  if (!drafts[k]) {
    drafts[k] = { result: '', points: 0, opponent_name: '', note: '', dirty: false };
  }
  return drafts[k];
}

function markDirty(playerId: string, round: number) {
  getDraft(playerId, round).dirty = true;
}

function setResult(playerId: string, round: number, result: MatchResult | '') {
  const cell = getDraft(playerId, round);
  cell.result = result;
  cell.points = result ? defaultPointsForResult(result, props.scoringRule) : 0;
  cell.dirty = true;
}

function onGridResultChange(playerId: string, round: number, event: Event) {
  const val = (event.target as HTMLSelectElement).value as MatchResult | '';
  const cell = getDraft(playerId, round);
  cell.result = val;
  if (val) {
    cell.points = defaultPointsForResult(val, props.scoringRule);
  } else {
    cell.points = 0;
  }
  cell.dirty = true;
}

function addRound() {
  extraRounds.value = editRoundNumbers.value.length + 1;
}

function playerDraftTotal(playerId: string) {
  let sum = 0;
  for (const r of editRoundNumbers.value) {
    const cell = drafts[cellKey(playerId, r)];
    if (cell && cell.result) sum += Number(cell.points || 0);
  }
  return Math.round(sum * 100) / 100;
}

function emitSave() {
  const items: Array<{
    playerId: string;
    round_number: number;
    result: MatchResult | null;
    points: number;
    opponent_name: string | null;
    note: string | null;
  }> = [];

  for (const player of props.players) {
    for (const r of editRoundNumbers.value) {
      const cell = drafts[cellKey(player.documentId, r)];
      if (!cell || !cell.dirty) continue;
      items.push({
        playerId: player.documentId,
        round_number: r,
        result: cell.result || null,
        points: cell.result ? Number(cell.points || 0) : 0,
        opponent_name: cell.opponent_name.trim() || null,
        note: cell.note.trim() || null,
      });
    }
  }

  emit('save', items);
}

function resultPillClass(result: MatchResult) {
  switch (result) {
    case 'win':
      return 'border-win/40 bg-win/15 text-win';
    case 'draw':
      return 'border-line-strong bg-elevated text-ink-soft';
    case 'bye':
      return 'border-accent/40 bg-accent/15 text-accent';
    default:
      return 'border-loss/35 bg-loss/15 text-loss';
  }
}

function selectResultClass(result: MatchResult | '') {
  switch (result) {
    case 'win':
      return 'border-win/40 bg-win/10 text-win';
    case 'draw':
      return 'border-draw/40 bg-draw/10 text-draw';
    case 'bye':
      return 'border-accent/40 bg-accent/10 text-accent';
    case 'loss':
      return 'border-loss/35 bg-loss/10 text-loss';
    default:
      return 'border-line bg-base text-muted';
  }
}
</script>
