import type {
  AdminInviteCandidatesResponse,
  AdminInviteRequest,
  AdminInviteResponse,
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
  TournamentFormat,
  TournamentFormatFilter,
  TournamentFormatItem,
  FormatColorPreset,
} from '~/types';
import { useAuthStore } from '~/stores/auth';
import type { ExportedSeasonMeta } from '~/utils/exportImport';

export function extractApiError(err: any): string {
  const apiError = err?.data?.error || err?.response?._data?.error;
  const fieldErrors = apiError?.details?.errors;
  if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
    const details = fieldErrors
      .map((item: any) => {
        const field = Array.isArray(item?.path) && item.path.length > 0 ? `${item.path.join('.')}: ` : '';
        return `${field}${item?.message || ''}`.trim();
      })
      .filter(Boolean);
    if (details.length > 0) return details.join(' | ');
  }

  return (
    apiError?.message ||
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

  async function fetchAllPages<T>(
    path: string,
    query: Record<string, any> = {}
  ): Promise<StrapiListResponse<T>> {
    const all: T[] = [];
    let page = 1;
    let pageCount = 1;
    let lastMeta: StrapiListResponse<T>['meta'];
    do {
      const res = await request<StrapiListResponse<T>>(path, {
        query: {
          ...query,
          'pagination[page]': page,
          'pagination[pageSize]': 100,
        },
      });
      all.push(...(res.data || []));
      lastMeta = res.meta;
      pageCount = res.meta?.pagination?.pageCount || 1;
      page += 1;
    } while (page <= pageCount);
    return { data: all, meta: lastMeta };
  }

  // ===== PUBLIC READ & ANALYTICS =====
  function getSeasons() {
    return fetchAllPages<Season>('/seasons', {
      'sort[0]': 'start_date:desc',
      'sort[1]': 'createdAt:desc',
    });
  }

  function getTournamentFormats() {
    return fetchAllPages<TournamentFormatItem>('/tournament-formats', {
      'populate[icon]': 'true',
      'sort[0]': 'sort_order:asc',
      'sort[1]': 'id:asc',
    });
  }

  function createTournamentFormat(payload: {
    name: string;
    slug?: string;
    short_label?: string | null;
    color?: FormatColorPreset | string;
    icon?: number | null;
    icon_url?: string | null;
    sort_order?: number;
    is_active?: boolean;
  }) {
    return request<StrapiSingleResponse<TournamentFormatItem>>('/tournament-formats', {
      method: 'POST',
      body: { data: payload },
      authRequired: true,
    });
  }

  function updateTournamentFormat(
    documentId: string,
    payload: Partial<{
      name: string;
      slug: string;
      short_label: string | null;
      color: FormatColorPreset | string;
      icon: number | null;
      icon_url: string | null;
      sort_order: number;
      is_active: boolean;
    }>
  ) {
    return request<StrapiSingleResponse<TournamentFormatItem>>(
      `/tournament-formats/${documentId}`,
      {
        method: 'PUT',
        body: { data: payload },
        authRequired: true,
      }
    );
  }

  function deleteTournamentFormat(documentId: string) {
    return request(`/tournament-formats/${documentId}`, {
      method: 'DELETE',
      authRequired: true,
    });
  }

  function getLeaderboard(seasonId?: string, format?: TournamentFormatFilter) {
    const query: Record<string, string> = {};
    if (seasonId) query.seasonId = seasonId;
    if (format && format !== 'all') query.format = format;
    return request<LeaderboardResponse>('/leaderboard', {
      query: Object.keys(query).length ? query : undefined,
    });
  }

  function getSyncVersion() {
    return request<{ version: string; checkedAt: string }>('/sync-version');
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
    return fetchAllPages<Tournament>('/tournaments', query);
  }

  function getTournamentById(documentId: string) {
    return request<StrapiSingleResponse<Tournament>>(`/tournaments/${documentId}`, {
      query: {
        'populate[season]': 'true',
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
    return fetchAllPages<Player>('/players', {
      populate: 'avatar',
      'sort[0]': 'name:asc',
    });
  }

  function getPlayerHistory(
    playerId: string,
    seasonId?: string,
    format?: TournamentFormatFilter
  ) {
    const query: Record<string, string> = {};
    if (seasonId) query.seasonId = seasonId;
    if (format && format !== 'all') query.format = format;
    return request<PlayerHistoryResponse>(`/players/${playerId}/history`, {
      query: Object.keys(query).length ? query : undefined,
    });
  }

  // ===== ADMIN MUTATIONS =====
  function createSeason(payload: {
    name: string;
    slug?: string;
    start_date?: string | null;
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
    name?: string;
    slug?: string;
    challonge_url?: string | null;
    challonge_slug?: string | null;
    start_date?: string | null;
    status?: TournamentStatus;
    tier?: TournamentTier;
    format?: TournamentFormat;
    total_rounds?: number;
    scoring_rule?: ScoringRule;
    season?: string | null;
  }) {
    return request<
      StrapiSingleResponse<Tournament> & {
        meta?: {
          sync?: {
            message: string;
            challonge_slug: string;
            participants_count: number;
            total_rounds: number;
            created_players: number;
            created_scores: number;
            updated_scores: number;
          };
        };
      }
    >('/tournaments', {
      method: 'POST',
      body: { data: payload },
      authRequired: true,
    });
  }

  function previewChallonge(payload: {
    challonge_url?: string;
    challonge_slug?: string;
    scoring_rule?: ScoringRule;
  }) {
    return request<{
      challonge_slug: string;
      tournament_name: string | null;
      status: TournamentStatus;
      start_date: string | null;
      participants_count: number;
      total_rounds: number;
      entries_count: number;
    }>('/tournaments/preview-challonge', {
      method: 'POST',
      body: payload,
      authRequired: true,
    });
  }

  function updateTournament(
    documentId: string,
    payload: Partial<{
      name: string;
      challonge_url: string | null;
      challonge_slug: string | null;
      start_date: string | null;
      status: TournamentStatus;
      tier: TournamentTier;
      format: TournamentFormat;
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

  function importSchedule(payload: {
    seasonId?: string | null;
    overrideSeason?: boolean;
    duplicateMode?: 'skip' | 'update';
    seasons?: ExportedSeasonMeta[];
    items: Array<{
      name: string;
      start_date: string;
      tier?: string | null;
      format?: string | null;
      status?: string | null;
      total_rounds?: number | null;
      challonge_url?: string | null;
      challonge_slug?: string | null;
      season?: string | null;
      season_slug?: string | null;
      season_start_date?: string | null;
      season_end_date?: string | null;
      season_status?: SeasonStatus | string | null;
      season_description?: string | null;
      season_meta?: ExportedSeasonMeta | null;
    }>;
  }) {
    return request<{
      message: string;
      created: number;
      updated: number;
      skipped: number;
      seasonsCreated?: number;
      createdSeasons?: Array<{
        documentId: string;
        name: string;
        slug: string;
        status: string;
      }>;
      errors: string[];
    }>('/tournaments/import-schedule', {
      method: 'POST',
      body: payload,
      authRequired: true,
    });
  }

  function importLeaderboard(payload: {
    seasonId?: string | null;
    format?: string | null;
    tournamentName?: string | null;
    entries: Array<{
      name: string;
      nickname?: string | null;
      challonge_username?: string | null;
      wins: number;
      draws: number;
      losses: number;
      byes?: number;
      total_points: number;
    }>;
  }) {
    return request<{
      message: string;
      tournamentDocumentId: string;
      tournamentName: string;
      playersCount: number;
      createdPlayersCount: number;
      scoresCount: number;
    }>('/leaderboard/import', {
      method: 'POST',
      body: payload,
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
      result: MatchResult | null;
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

  function getAdminInviteCandidates() {
    return request<AdminInviteCandidatesResponse>('/admin-invites/candidates', {
      authRequired: true,
    });
  }

  function inviteAdmin(payload: AdminInviteRequest) {
    return request<AdminInviteResponse>('/admin-invites/invite', {
      method: 'POST',
      body: payload,
      authRequired: true,
    });
  }

  return {
    baseUrl,
    getMediaUrl,
    getSeasons,
    getTournamentFormats,
    createTournamentFormat,
    updateTournamentFormat,
    deleteTournamentFormat,
    getLeaderboard,
    getSyncVersion,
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
    previewChallonge,
    importChallonge,
    importSchedule,
    importLeaderboard,
    createPlayer,
    updatePlayer,
    deletePlayer,
    uploadFile,
    bulkSaveScores,
    getAdminInviteCandidates,
    inviteAdmin,
  };
}
