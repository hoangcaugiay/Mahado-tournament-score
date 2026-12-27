<template>
  <div class="mahado-card overflow-hidden">
    <!-- Read-only Tournament Matrix -->
    <template v-if="!editable">
      <div v-if="rows.length === 0" class="px-4 py-14 text-center text-sm text-muted">
        Chưa có dữ liệu điểm cho giải đấu này.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[600px] text-sm">
          <thead>
            <tr class="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
              <th class="sticky left-0 z-10 w-12 bg-surface py-3 pl-4">#</th>
              <th class="sticky left-12 z-10 min-w-[170px] bg-surface py-3 pr-4">Người chơi</th>
              <th v-for="r in roundNumbers" :key="r" class="px-1.5 py-3 text-center">
                R{{ r }}
              </th>
              <th class="px-3 py-3 text-right">W–D–L</th>
              <th v-if="showBonusColumn" class="px-3 py-3 text-right">Bonus</th>
              <th class="py-3 pl-3 pr-4 text-right">Tổng</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr
              v-for="(row, idx) in rows"
              :key="row.player.documentId"
              class="transition-colors duration-150 hover:bg-elevated/50"
            >
              <td class="sticky left-0 z-10 bg-surface py-3 pl-4 font-display text-sm font-bold tabular-nums">
                <span :class="rankTextClass(idx + 1)">{{ idx + 1 }}</span>
              </td>
              <td class="sticky left-12 z-10 bg-surface py-3 pr-4">
                <NuxtLink
                  :to="`/players/${row.player.documentId}`"
                  class="block truncate font-semibold text-ink transition-colors hover:text-accent"
                >
                  {{ row.player.name }}
                </NuxtLink>
                <div v-if="row.player.nickname" class="truncate text-xs text-muted">
                  {{ row.player.nickname }}
                </div>
              </td>
              <td v-for="r in roundNumbers" :key="r" class="px-1.5 py-2.5 text-center">
                <span
                  v-if="row.byRound[r]"
                  class="inline-flex h-8 min-w-[3.25rem] flex-col items-center justify-center rounded-md border px-1.5 text-[11px] font-bold leading-none tabular-nums"
                  :class="resultBadgeClass(row.byRound[r].result)"
                  :title="row.byRound[r].opponent_name ? `vs ${row.byRound[r].opponent_name}` : row.byRound[r].note || ''"
                >
                  <span>{{ resultLabel(row.byRound[r].result) }}</span>
                  <span class="mt-0.5 text-[10px] font-medium opacity-80">
                    +{{ formatPoints(row.byRound[r].points) }}
                  </span>
                </span>
                <span v-else class="text-xs text-muted/40">—</span>
              </td>
              <td class="px-3 py-3 text-right text-xs font-medium tabular-nums whitespace-nowrap">
                <span class="text-win">{{ row.wins }}</span>
                <span class="mx-0.5 text-muted/50">–</span>
                <span class="text-draw">{{ row.draws }}</span>
                <span class="mx-0.5 text-muted/50">–</span>
                <span class="text-loss">{{ row.losses }}</span>
              </td>
              <td v-if="showBonusColumn" class="px-3 py-3 text-right text-xs font-semibold tabular-nums whitespace-nowrap">
                <span v-if="row.bonus > 0" class="text-accent">+{{ formatPoints(row.bonus) }}</span>
                <span v-else class="text-muted/50">—</span>
              </td>
              <td
                class="py-3 pl-3 pr-4 text-right font-display text-xl font-bold tabular-nums whitespace-nowrap"
                :class="idx === 0 ? 'text-gold' : 'text-ink'"
              >
                {{ formatPoints(row.grandTotal) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Editable Admin Matrix -->
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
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

        <button
          type="button"
          class="mahado-btn-primary"
          :disabled="saving || players.length === 0"
          @click="emitSave"
        >
          <Save class="h-4 w-4" />
          {{ saving ? 'Đang lưu…' : 'Lưu hàng loạt' }}
        </button>
      </div>

      <div v-if="players.length === 0" class="px-4 py-14 text-center text-sm text-muted">
        Chưa có người chơi. Thêm người chơi ở tab "Người chơi" trước.
      </div>

      <!-- Single round detailed editor -->
      <div v-else-if="viewRound !== 'all'" class="overflow-x-auto">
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
            <tr v-for="player in players" :key="player.documentId">
              <td class="py-2.5 pl-4 pr-3">
                <div class="font-medium text-ink">{{ player.name }}</div>
                <div v-if="player.nickname" class="text-xs text-muted">{{ player.nickname }}</div>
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

      <!-- Full grid editor -->
      <div v-else class="overflow-x-auto">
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
            <tr v-for="player in players" :key="player.documentId">
              <td class="sticky left-0 z-10 bg-surface py-2.5 pl-4 pr-3">
                <div class="font-medium text-ink">{{ player.name }}</div>
                <div v-if="player.nickname" class="text-xs text-muted">{{ player.nickname }}</div>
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
              <td class="py-2.5 pl-3 pr-4 text-right font-display text-xl font-bold tabular-nums text-ink">
                {{ formatPoints(playerDraftTotal(player.documentId)) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { Plus, Save } from 'lucide-vue-next';
import type {
  MatchResult,
  Player,
  RoundScore,
  ScoringRule,
  TournamentStatus,
} from '~/types';
import { defaultPointsForResult, formatPoints, resultLabel } from '~/utils/format';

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
      result: MatchResult;
      points: number;
      opponent_name: string | null;
      note: string | null;
    }>,
  ];
}>();

const resultOptions: Array<{ value: MatchResult; label: string; activeClass: string }> = [
  { value: 'win', label: 'Win', activeClass: 'bg-win/15 text-win' },
  { value: 'draw', label: 'Draw', activeClass: 'bg-draw/15 text-draw' },
  { value: 'loss', label: 'Loss', activeClass: 'bg-loss/15 text-loss' },
  { value: 'bye', label: 'Bye', activeClass: 'bg-accent/15 text-accent' },
];

const showBonusColumn = computed(() => {
  if (props.tournamentStatus !== 'completed') return false;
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
    return {
      ...row,
      bonus: Math.round(bonus * 100) / 100,
      grandTotal: Math.round((row.total + bonus) * 100) / 100,
    };
  });
});

function rankTextClass(rank: number) {
  if (rank === 1) return 'text-gold';
  if (rank === 2) return 'text-silver';
  if (rank === 3) return 'text-bronze';
  return 'text-muted';
}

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

function setResult(playerId: string, round: number, result: MatchResult) {
  const cell = getDraft(playerId, round);
  cell.result = result;
  cell.points = defaultPointsForResult(result, props.scoringRule);
  cell.dirty = true;
}

function onGridResultChange(playerId: string, round: number, event: Event) {
  const val = (event.target as HTMLSelectElement).value as MatchResult | '';
  const cell = getDraft(playerId, round);
  cell.result = val;
  if (val) {
    cell.points = defaultPointsForResult(val, props.scoringRule);
    cell.dirty = true;
  } else {
    cell.points = 0;
    cell.dirty = false;
  }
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
    result: MatchResult;
    points: number;
    opponent_name: string | null;
    note: string | null;
  }> = [];

  for (const player of props.players) {
    for (const r of editRoundNumbers.value) {
      const cell = drafts[cellKey(player.documentId, r)];
      if (!cell || !cell.result) continue;
      items.push({
        playerId: player.documentId,
        round_number: r,
        result: cell.result,
        points: Number(cell.points || 0),
        opponent_name: cell.opponent_name.trim() || null,
        note: cell.note.trim() || null,
      });
    }
  }

  emit('save', items);
}

function resultBadgeClass(result: MatchResult) {
  switch (result) {
    case 'win':
      return 'border-win/30 bg-win/10 text-win';
    case 'draw':
      return 'border-draw/30 bg-draw/10 text-draw';
    case 'bye':
      return 'border-accent/30 bg-accent/10 text-accent';
    default:
      return 'border-loss/25 bg-loss/10 text-loss';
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
