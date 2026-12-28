export type SeasonStatus = 'upcoming' | 'active' | 'ended';
export type TournamentStatus = 'upcoming' | 'ongoing' | 'completed';
export type TournamentTier = 'weekly' | 'monthly' | 'major' | 'fun';
export type MatchResult = 'win' | 'draw' | 'loss' | 'bye';

export interface ScoringRule {
  win: number;
  draw: number;
  loss: number;
  bye: number;
  top4_bonus: number;
  top8_bonus: number;
}

export interface StrapiMedia {
  id: number;
  url: string;
  name?: string;
  alternativeText?: string | null;
}

export interface Season {
  id: number;
  documentId: string;
  name: string;
  slug: string;
  start_date?: string | null;
  end_date?: string | null;
  status: SeasonStatus;
  description?: string | null;
  tournaments?: Tournament[];
}

export interface Player {
  id: number;
  documentId: string;
  name: string;
  nickname?: string | null;
  challonge_username?: string | null;
  avatar?: StrapiMedia | null;
  avatar_url?: string | null;
  bio?: string | null;
}

export interface Tournament {
  id: number;
  documentId: string;
  name: string;
  slug: string;
  challonge_url?: string | null;
  challonge_slug?: string | null;
  start_date?: string | null;
  status: TournamentStatus;
  tier?: TournamentTier | null;
  total_rounds: number;
  scoring_rule?: ScoringRule | null;
  season?: Season | null;
  round_scores?: RoundScore[];
}

export interface RoundScore {
  id: number;
  documentId: string;
  round_number: number;
  points: number;
  result: MatchResult;
  opponent_name?: string | null;
  note?: string | null;
  tournament?: Tournament | null;
  player?: Player | null;
}

export interface LeaderboardTournamentBreakdown {
  tournament_id: number;
  tournament_document_id: string;
  tournament_name: string;
  tournament_slug: string;
  tournament_status: TournamentStatus;
  tournament_tier?: TournamentTier;
  start_date: string;
  base_points: number;
  bonus_points: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  placement: number | null;
}

export interface LeaderboardEntry {
  rank: number;
  player: {
    id: number;
    documentId: string;
    name: string;
    nickname: string | null;
    challonge_username: string | null;
    avatar_url: string | null;
  };
  total_points: number;
  base_points: number;
  bonus_points: number;
  tournaments_played: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  win_rate: number;
  tournaments: LeaderboardTournamentBreakdown[];
}

export interface LeaderboardResponse {
  season: Season | null;
  stats: {
    total_players: number;
    total_tournaments: number;
    completed_tournaments: number;
    ongoing_tournaments: number;
    total_matches: number;
  };
  leaderboard: LeaderboardEntry[];
}

export interface PlayerHistoryResponse {
  player: Player & { avatar_url: string | null };
  summary: {
    total_points: number;
    tournaments_played: number;
    wins: number;
    draws: number;
    losses: number;
    byes: number;
    win_rate: number;
  };
  seasons: Array<{
    id: number;
    documentId: string;
    name: string;
    slug: string;
    status: SeasonStatus;
    points: number;
    wins: number;
    draws: number;
    losses: number;
    byes: number;
    tournaments_played: number;
  }>;
  tournaments: Array<{
    id: number;
    documentId: string;
    name: string;
    slug: string;
    start_date: string;
    status: TournamentStatus;
    challonge_url: string | null;
    season: Season | null;
    points: number;
    wins: number;
    draws: number;
    losses: number;
    byes: number;
    rounds: Array<{
      id: number;
      documentId: string;
      round_number: number;
      points: number;
      result: MatchResult;
      opponent_name: string | null;
      note: string | null;
    }>;
  }>;
}

export interface StrapiListResponse<T> {
  data: T[];
  meta?: {
    pagination?: {
      page: number;
      pageSize: number;
      pageCount: number;
      total: number;
    };
  };
}

export interface StrapiSingleResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface AuthUser {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  confirmed?: boolean;
  blocked?: boolean;
  role?: {
    id: number;
    name: string;
    type: string;
  };
}

export interface AdminInviteUserSummary {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  confirmed: boolean;
  blocked: boolean;
  role: {
    id: number;
    name: string;
    type: string;
  } | null;
  linkedPlayer: {
    id: number;
    documentId: string;
    name: string;
  } | null;
}

export interface AdminInviteCandidatePlayer {
  id: number;
  documentId: string;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
  avatar_url: string | null;
  linkedUser: AdminInviteUserSummary | null;
  inviteStatus: 'no_account' | 'has_user' | 'already_admin';
}

export interface AdminInviteCandidatesResponse {
  admins: AdminInviteUserSummary[];
  eligibleUsers: AdminInviteUserSummary[];
  players: AdminInviteCandidatePlayer[];
  defaultPasswordConfigured: boolean;
}

export type AdminInviteRequest =
  | {
      targetType: 'user';
      userId: number | string;
    }
  | {
      targetType: 'player';
      playerId: string | number;
      username?: string;
      password?: string;
      email?: string;
    };

export interface AdminInviteResponse {
  status: 'created_and_invited' | 'promoted' | 'already_admin';
  accountCreated: boolean;
  message: string;
  user: AdminInviteUserSummary;
  player: {
    id: number;
    documentId: string;
    name: string;
  } | null;
  defaultPassword?: string;
}
