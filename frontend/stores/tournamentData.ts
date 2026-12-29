import { defineStore } from 'pinia';
import type {
  LeaderboardResponse,
  PlayerHistoryResponse,
  RoundScore,
  Tournament,
  TournamentFormatFilter,
} from '~/types';
import { useSeasonsStore } from '~/stores/seasons';
import { useFormatsStore } from '~/stores/formats';

const VERSION_CHECK_INTERVAL_MS = 10_000;

export const useTournamentDataStore = defineStore('tournamentData', () => {
  const leaderboardBySeason = ref<Record<string, LeaderboardResponse>>({});
  const tournamentsBySeason = ref<Record<string, Tournament[]>>({});
  const tournamentDetailById = ref<
    Record<string, { tournament: Tournament; scores: RoundScore[] }>
  >({});
  const playerHistoryById = ref<Record<string, PlayerHistoryResponse>>({});

  const lastSyncVersion = ref('');
  const lastCheckedAt = ref(0);
  const activeRouteContext = ref<{
    kind: 'leaderboard' | 'tournaments' | 'tournament-detail' | 'player' | 'calendar' | 'other';
    id?: string;
    seasonId?: string;
    format?: TournamentFormatFilter;
  }>({ kind: 'other' });

  const inflightLeaderboard = new Map<string, Promise<LeaderboardResponse>>();
  const inflightTournaments = new Map<string, Promise<Tournament[]>>();
  const inflightDetail = new Map<
    string,
    Promise<{ tournament: Tournament; scores: RoundScore[] }>
  >();
  const inflightPlayer = new Map<string, Promise<PlayerHistoryResponse>>();

  const leaderboardTokens = new Map<string, number>();
  const tournamentsTokens = new Map<string, number>();
  const detailTokens = new Map<string, number>();
  const playerTokens = new Map<string, number>();

  const staleLeaderboardKeys = new Set<string>();
  const staleTournamentsKeys = new Set<string>();
  const staleDetailKeys = new Set<string>();
  const stalePlayerKeys = new Set<string>();

  function seasonKey(seasonId?: string, format: TournamentFormatFilter = 'all') {
    return `${seasonId || '__default__'}::${format || 'all'}`;
  }

  function playerKey(id: string, seasonId?: string, format: TournamentFormatFilter = 'all') {
    return `${id}:${seasonId || 'all'}::${format || 'all'}`;
  }

  function nextToken(map: Map<string, number>, key: string): number {
    const token = (map.get(key) || 0) + 1;
    map.set(key, token);
    return token;
  }

  function getCachedLeaderboard(
    seasonId?: string,
    format: TournamentFormatFilter = 'all'
  ): LeaderboardResponse | null {
    return leaderboardBySeason.value[seasonKey(seasonId, format)] || null;
  }

  function getCachedTournaments(seasonId?: string): Tournament[] | null {
    const key = seasonId || '__all__';
    return tournamentsBySeason.value[key] || null;
  }

  function getCachedTournamentDetail(
    id: string
  ): { tournament: Tournament; scores: RoundScore[] } | null {
    return tournamentDetailById.value[id] || null;
  }

  function getCachedPlayerHistory(
    id: string,
    seasonId?: string,
    format: TournamentFormatFilter = 'all'
  ): PlayerHistoryResponse | null {
    return playerHistoryById.value[playerKey(id, seasonId, format)] || null;
  }

  async function ensureLeaderboard(
    seasonId?: string,
    options: { force?: boolean; format?: TournamentFormatFilter } = {}
  ): Promise<LeaderboardResponse> {
    const fmt: TournamentFormatFilter = options.format || 'all';
    const key = seasonKey(seasonId, fmt);
    if (!options.force && !staleLeaderboardKeys.has(key) && leaderboardBySeason.value[key]) {
      return leaderboardBySeason.value[key];
    }

    const existingPromise = inflightLeaderboard.get(key);
    if (existingPromise && !options.force) {
      return existingPromise;
    }

    const token = nextToken(leaderboardTokens, key);
    const api = useApi();
    const promise = api
      .getLeaderboard(seasonId || undefined, fmt)
      .then((res) => {
        if (leaderboardTokens.get(key) !== token) {
          return leaderboardBySeason.value[key] || res;
        }
        leaderboardBySeason.value[key] = res;
        staleLeaderboardKeys.delete(key);
        if (!seasonId && res.season?.documentId) {
          const resolvedKey = seasonKey(res.season.documentId, fmt);
          leaderboardBySeason.value[resolvedKey] = res;
          staleLeaderboardKeys.delete(resolvedKey);
        }
        return res;
      })
      .finally(() => {
        if (leaderboardTokens.get(key) === token) {
          inflightLeaderboard.delete(key);
        }
      });

    inflightLeaderboard.set(key, promise);
    return promise;
  }

  async function ensureTournaments(
    seasonId?: string,
    options: { force?: boolean } = {}
  ): Promise<Tournament[]> {
    const key = seasonId || '__all__';
    if (!options.force && !staleTournamentsKeys.has(key) && tournamentsBySeason.value[key]) {
      return tournamentsBySeason.value[key];
    }

    const existingPromise = inflightTournaments.get(key);
    if (existingPromise && !options.force) {
      return existingPromise;
    }

    const token = nextToken(tournamentsTokens, key);
    const api = useApi();
    const promise = api
      .getTournaments({ seasonId: seasonId || undefined })
      .then((res) => {
        if (tournamentsTokens.get(key) !== token) {
          return tournamentsBySeason.value[key] || (res.data || []);
        }
        const list = res.data || [];
        tournamentsBySeason.value[key] = list;
        staleTournamentsKeys.delete(key);
        return list;
      })
      .finally(() => {
        if (tournamentsTokens.get(key) === token) {
          inflightTournaments.delete(key);
        }
      });

    inflightTournaments.set(key, promise);
    return promise;
  }

  async function ensureTournamentDetail(
    id: string,
    options: { force?: boolean } = {}
  ): Promise<{ tournament: Tournament; scores: RoundScore[] }> {
    if (!options.force && !staleDetailKeys.has(id) && tournamentDetailById.value[id]) {
      return tournamentDetailById.value[id];
    }

    const existingPromise = inflightDetail.get(id);
    if (existingPromise && !options.force) {
      return existingPromise;
    }

    const token = nextToken(detailTokens, id);
    const api = useApi();
    const promise = Promise.all([api.getTournamentById(id), api.getAllRoundScores(id)])
      .then(([tRes, scores]) => {
        const payload = { tournament: tRes.data, scores };
        if (detailTokens.get(id) !== token) {
          return tournamentDetailById.value[id] || payload;
        }
        tournamentDetailById.value[id] = payload;
        staleDetailKeys.delete(id);
        return payload;
      })
      .finally(() => {
        if (detailTokens.get(id) === token) {
          inflightDetail.delete(id);
        }
      });

    inflightDetail.set(id, promise);
    return promise;
  }

  async function ensurePlayerHistory(
    id: string,
    options: { force?: boolean; seasonId?: string; format?: TournamentFormatFilter } = {}
  ): Promise<PlayerHistoryResponse> {
    const fmt: TournamentFormatFilter = options.format || 'all';
    const key = playerKey(id, options.seasonId, fmt);
    if (!options.force && !stalePlayerKeys.has(key) && playerHistoryById.value[key]) {
      return playerHistoryById.value[key];
    }

    const existingPromise = inflightPlayer.get(key);
    if (existingPromise && !options.force) {
      return existingPromise;
    }

    const token = nextToken(playerTokens, key);
    const api = useApi();
    const promise = api
      .getPlayerHistory(id, options.seasonId || undefined, fmt)
      .then((res) => {
        if (playerTokens.get(key) !== token) {
          return playerHistoryById.value[key] || res;
        }
        playerHistoryById.value[key] = res;
        stalePlayerKeys.delete(key);
        return res;
      })
      .finally(() => {
        if (playerTokens.get(key) === token) {
          inflightPlayer.delete(key);
        }
      });

    inflightPlayer.set(key, promise);
    return promise;
  }

  function patchCachedTournamentStartDate(documentId: string, startDate: string | null): void {
    for (const key of Object.keys(tournamentsBySeason.value)) {
      const list = tournamentsBySeason.value[key];
      if (!list) continue;
      let updated = false;
      const nextList = list.map((t) => {
        if (t.documentId !== documentId) return t;
        updated = true;
        return { ...t, start_date: startDate };
      });
      if (updated) {
        tournamentsBySeason.value[key] = nextList;
      }
    }

    const cachedDetail = tournamentDetailById.value[documentId];
    if (cachedDetail) {
      tournamentDetailById.value[documentId] = {
        ...cachedDetail,
        tournament: { ...cachedDetail.tournament, start_date: startDate },
      };
    }
  }

  function markAllStale(): void {
    for (const k of inflightLeaderboard.keys()) nextToken(leaderboardTokens, k);
    for (const k of inflightTournaments.keys()) nextToken(tournamentsTokens, k);
    for (const k of inflightDetail.keys()) nextToken(detailTokens, k);
    for (const k of inflightPlayer.keys()) nextToken(playerTokens, k);

    for (const k of Object.keys(leaderboardBySeason.value)) staleLeaderboardKeys.add(k);
    for (const k of Object.keys(tournamentsBySeason.value)) staleTournamentsKeys.add(k);
    for (const k of Object.keys(tournamentDetailById.value)) staleDetailKeys.add(k);
    for (const k of Object.keys(playerHistoryById.value)) stalePlayerKeys.add(k);
  }

  function invalidateAll() {
    for (const k of inflightLeaderboard.keys()) nextToken(leaderboardTokens, k);
    for (const k of inflightTournaments.keys()) nextToken(tournamentsTokens, k);
    for (const k of inflightDetail.keys()) nextToken(detailTokens, k);
    for (const k of inflightPlayer.keys()) nextToken(playerTokens, k);

    leaderboardBySeason.value = {};
    tournamentsBySeason.value = {};
    tournamentDetailById.value = {};
    playerHistoryById.value = {};
    staleLeaderboardKeys.clear();
    staleTournamentsKeys.clear();
    staleDetailKeys.clear();
    stalePlayerKeys.clear();
    lastCheckedAt.value = 0;
  }

  async function checkForUpdates(options: { force?: boolean } = {}) {
    if (!import.meta.client) return false;
    const now = Date.now();
    if (!options.force && now - lastCheckedAt.value < VERSION_CHECK_INTERVAL_MS) {
      return false;
    }

    const api = useApi();
    let res: { version: string };
    try {
      res = await api.getSyncVersion();
    } catch {
      return false;
    }
    lastCheckedAt.value = Date.now();

    if (!lastSyncVersion.value) {
      lastSyncVersion.value = res.version;
      return false;
    }

    if (res.version === lastSyncVersion.value) {
      return false;
    }

    // Database changed -> mark cached entries stale while keeping them visible (SWR)
    lastSyncVersion.value = res.version;
    const seasonsStore = useSeasonsStore();
    const formatsStore = useFormatsStore();
    const ctx = activeRouteContext.value;

    const activeSeasonId = ctx.seasonId ?? seasonsStore.selectedSeasonId;
    for (const k of Object.keys(leaderboardBySeason.value)) staleLeaderboardKeys.add(k);
    for (const k of Object.keys(tournamentsBySeason.value)) staleTournamentsKeys.add(k);
    for (const k of Object.keys(tournamentDetailById.value)) staleDetailKeys.add(k);
    for (const k of Object.keys(playerHistoryById.value)) stalePlayerKeys.add(k);

    try {
      await Promise.all([seasonsStore.fetchSeasons(true), formatsStore.fetchFormats(true)]);
      const tasks: Promise<unknown>[] = [];
      if (ctx.kind === 'leaderboard') {
        tasks.push(
          ensureLeaderboard(activeSeasonId || undefined, {
            force: true,
            format: ctx.format || 'all',
          })
        );
      } else if (ctx.kind === 'tournaments') {
        tasks.push(ensureTournaments(activeSeasonId || undefined, { force: true }));
      } else if (ctx.kind === 'calendar') {
        tasks.push(ensureTournaments(activeSeasonId || undefined, { force: true }));
      } else if (ctx.kind === 'tournament-detail' && ctx.id) {
        tasks.push(ensureTournamentDetail(ctx.id, { force: true }));
      } else if (ctx.kind === 'player' && ctx.id) {
        tasks.push(
          ensurePlayerHistory(ctx.id, {
            force: true,
            seasonId: ctx.seasonId,
            format: ctx.format || 'all',
          })
        );
      }
      await Promise.all(tasks);
    } catch {
      // Keep cached UI responsive even if silent background refresh fails
    }

    return true;
  }

  return {
    leaderboardBySeason,
    tournamentsBySeason,
    tournamentDetailById,
    playerHistoryById,
    lastSyncVersion,
    activeRouteContext,
    getCachedLeaderboard,
    getCachedTournaments,
    getCachedTournamentDetail,
    getCachedPlayerHistory,
    ensureLeaderboard,
    ensureTournaments,
    ensureTournamentDetail,
    ensurePlayerHistory,
    patchCachedTournamentStartDate,
    markAllStale,
    invalidateAll,
    checkForUpdates,
  };
});
