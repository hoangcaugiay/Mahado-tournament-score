import type {
  LeaderboardResponse,
  MatchResult,
  Player,
  PlayerHistoryResponse,
  RoundScore,
  Season,
  SeasonStatus,
  ScoringRule,
  StrapiListResponse,
  StrapiMedia,
  StrapiSingleResponse,
  Tournament,
  TournamentStatus,
  TournamentTier,
} from '~/types';
import { useAuthStore } from '~/stores/auth';

export function extractApiError(err: any): string {
  return (
    err?.data?.error?.message ||
    err?.response?._data?.error?.message ||
    err?.data?.message ||
    err?.message ||
    'Đã xảy ra lỗi khi kết nối máy chủ.'
  );
}

export function useApi() {
  const config = useRuntimeConfig();
  const auth = useAuthStore();
  const baseUrl = String(config.public.apiBase || 'http://localhost:1337').replace(/\/+$/, '');

  function getMediaUrl(url?: string | null): string | null {
    if (!url) return null;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return `${baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  async function request<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
      query?: Record<string, any>;
      body?: any;
      authRequired?: boolean;
    } = {}
  ): Promise<T> {
    const headers: Record<string, string> = {};
    if (auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    } else if (options.authRequired) {
      throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
    }

    return await $fetch<T>(`${baseUrl}/api${path}`, {
      method: options.method || 'GET',
      query: options.query,
      body: options.body,
      headers,
    });
  }

  // ===== PUBLIC READ & ANALYTICS =====
  function getSeasons() {
    return request<StrapiListResponse<Season>>('/seasons', {
      query: {
        'sort[0]': 'start_date:desc',
        'pagination[pageSize]': 100,
      },
    });
  }

  function getLeaderboard(seasonId?: string) {
    return request<LeaderboardResponse>('/leaderboard', {
      query: seasonId ? { seasonId } : undefined,
    });
  }

  function getTournaments(params?: {
    seasonId?: string;
    status?: TournamentStatus | '';
    tier?: TournamentTier | '';
  }) {
    const query: Record<string, any> = {
      'populate[season]': 'true',
      'populate[round_scores][populate][player]': 'true',
      'sort[0]': 'start_date:desc',
      'pagination[pageSize]': 100,
    };
    if (params?.seasonId) {
      query['filters[season][documentId][$eq]'] = params.seasonId;
    }
    if (params?.status) {
      query['filters[status][$eq]'] = params.status;
    }
    if (params?.tier) {
      query['filters[tier][$eq]'] = params.tier;
    }
    return request<StrapiListResponse<Tournament>>('/tournaments', { query });
  }

  function getTournamentById(documentId: string) {
    return request<StrapiSingleResponse<Tournament>>(`/tournaments/${documentId}`, {
      query: {
        populate: {
          season: true,
        },
      },
    });
  }

  function getRoundScores(tournamentId: string) {
    return request<StrapiListResponse<RoundScore>>('/round-scores', {
      query: {
        'filters[tournament][documentId][$eq]': tournamentId,
        'populate[player][populate][avatar]': 'true',
        'populate[tournament]': 'true',
        'sort[0]': 'round_number:asc',
        'pagination[pageSize]': 200,
      },
    });
  }

  async function getAllRoundScores(tournamentId: string): Promise<RoundScore[]> {
    const all: RoundScore[] = [];
    let page = 1;
    let pageCount = 1;
    do {
      const res = await request<StrapiListResponse<RoundScore>>('/round-scores', {
        query: {
          'filters[tournament][documentId][$eq]': tournamentId,
          'populate[player][populate][avatar]': 'true',
          'populate[tournament]': 'true',
          'sort[0]': 'round_number:asc',
          'pagination[page]': page,
          'pagination[pageSize]': 200,
        },
      });
      all.push(...(res.data || []));
      pageCount = res.meta?.pagination?.pageCount || 1;
      page += 1;
    } while (page <= pageCount);
    return all;
  }

  function getPlayers() {
    return request<StrapiListResponse<Player>>('/players', {
      query: {
        populate: 'avatar',
        'sort[0]': 'name:asc',
        'pagination[pageSize]': 200,
      },
    });
  }

  function getPlayerHistory(playerId: string, seasonId?: string) {
    return request<PlayerHistoryResponse>(`/players/${playerId}/history`, {
      query: seasonId ? { seasonId } : undefined,
    });
  }

  // ===== ADMIN MUTATIONS =====
  function createSeason(payload: {
    name: string;
    start_date: string;
    end_date?: string | null;
    status: SeasonStatus;
    description?: string | null;
  }) {
    return request<StrapiSingleResponse<Season>>('/seasons', {
      method: 'POST',
      body: { data: payload },
      authRequired: true,
    });
  }

  function updateSeason(
    documentId: string,
    payload: Partial<{
      name: string;
      start_date: string;
      end_date: string | null;
      status: SeasonStatus;
      description: string | null;
    }>
  ) {
    return request<StrapiSingleResponse<Season>>(`/seasons/${documentId}`, {
      method: 'PUT',
      body: { data: payload },
      authRequired: true,
    });
  }

  function deleteSeason(documentId: string) {
    return request(`/seasons/${documentId}`, {
      method: 'DELETE',
      authRequired: true,
    });
  }

  function createTournament(payload: {
    name: string;
    challonge_url?: string | null;
    challonge_slug?: string | null;
    start_date: string;
    status: TournamentStatus;
    tier?: TournamentTier;
    total_rounds?: number;
    scoring_rule?: ScoringRule;
    season?: string | null;
  }) {
    return request<StrapiSingleResponse<Tournament>>('/tournaments', {
      method: 'POST',
      body: { data: payload },
      authRequired: true,
    });
  }

  function updateTournament(
    documentId: string,
    payload: Partial<{
      name: string;
      challonge_url: string | null;
      challonge_slug: string | null;
      start_date: string;
      status: TournamentStatus;
      tier: TournamentTier;
      total_rounds: number;
      scoring_rule: ScoringRule;
      season: string | null;
    }>
  ) {
    return request<StrapiSingleResponse<Tournament>>(`/tournaments/${documentId}`, {
      method: 'PUT',
      body: { data: payload },
      authRequired: true,
    });
  }

  function deleteTournament(documentId: string) {
    return request(`/tournaments/${documentId}`, {
      method: 'DELETE',
      authRequired: true,
    });
  }

  function importChallonge(
    documentId: string,
    payload?: { challonge_url?: string; challonge_slug?: string }
  ) {
    return request<{
      message: string;
      challonge_slug: string;
      participants_count: number;
      total_rounds: number;
      created_players: number;
      created_scores: number;
      updated_scores: number;
    }>(`/tournaments/${documentId}/import-challonge`, {
      method: 'POST',
      body: payload || {},
      authRequired: true,
    });
  }

  function createPlayer(payload: {
    name: string;
    nickname?: string | null;
    challonge_username?: string | null;
    bio?: string | null;
    avatar?: number | null;
  }) {
    return request<StrapiSingleResponse<Player>>('/players', {
      method: 'POST',
      body: { data: payload },
      authRequired: true,
    });
  }

  function updatePlayer(
    documentId: string,
    payload: Partial<{
      name: string;
      nickname: string | null;
      challonge_username: string | null;
      bio: string | null;
      avatar: number | null;
    }>
  ) {
    return request<StrapiSingleResponse<Player>>(`/players/${documentId}`, {
      method: 'PUT',
      body: { data: payload },
      authRequired: true,
    });
  }

  function deletePlayer(documentId: string) {
    return request(`/players/${documentId}`, {
      method: 'DELETE',
      authRequired: true,
    });
  }

  async function uploadFile(file: File): Promise<StrapiMedia> {
    if (!auth.token) {
      throw new Error('Vui lòng đăng nhập để tải ảnh lên.');
    }
    const formData = new FormData();
    formData.append('files', file);

    const res = await $fetch<StrapiMedia[]>(`${baseUrl}/api/upload`, {
      method: 'POST',
      body: formData,
      headers: {
        Authorization: `Bearer ${auth.token}`,
      },
    });
    return res[0];
  }

  function bulkSaveScores(payload: {
    tournamentId: string;
    scores: Array<{
      playerId: string;
      round_number: number;
      result: MatchResult;
      points: number;
      opponent_name?: string | null;
      note?: string | null;
    }>;
  }) {
    return request<{
      message: string;
      created: number;
      updated: number;
      total_rounds: number;
    }>('/round-scores/bulk', {
      method: 'POST',
      body: payload,
      authRequired: true,
    });
  }

  return {
    baseUrl,
    getMediaUrl,
    getSeasons,
    getLeaderboard,
    getTournaments,
    getTournamentById,
    getRoundScores,
    getAllRoundScores,
    getPlayers,
    getPlayerHistory,
    createSeason,
    updateSeason,
    deleteSeason,
    createTournament,
    updateTournament,
    deleteTournament,
    importChallonge,
    createPlayer,
    updatePlayer,
    deletePlayer,
    uploadFile,
    bulkSaveScores,
  };
}
