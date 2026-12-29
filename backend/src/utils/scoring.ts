export type TournamentFormat = string;
export type FormatFilter = string;

export function normalizeTournamentFormat(raw?: unknown): TournamentFormat {
  const normalized = String(raw || '').trim().toLowerCase();
  return normalized || 'edison';
}

export function normalizeFormatFilter(raw?: unknown): FormatFilter {
  const normalized = String(raw || '').trim().toLowerCase();
  if (!normalized || normalized === 'all') return 'all';
  return normalized;
}

export interface ScoringRule {
  win: number;
  draw: number;
  loss: number;
  bye: number;
  top4_bonus: number;
  top8_bonus: number;
}

export const DEFAULT_SCORING_RULE: ScoringRule = {
  win: 1,
  draw: 0.5,
  loss: 0,
  bye: 1,
  top4_bonus: 0,
  top8_bonus: 0,
};

export function normalizeScoringRule(raw: unknown): ScoringRule {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SCORING_RULE };
  }
  const obj = raw as Record<string, unknown>;
  const num = (val: unknown, fallback: number) => {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  return {
    win: num(obj.win, DEFAULT_SCORING_RULE.win),
    draw: num(obj.draw, DEFAULT_SCORING_RULE.draw),
    loss: num(obj.loss, DEFAULT_SCORING_RULE.loss),
    bye: num(obj.bye, DEFAULT_SCORING_RULE.bye),
    top4_bonus: num(obj.top4_bonus, DEFAULT_SCORING_RULE.top4_bonus),
    top8_bonus: num(obj.top8_bonus, DEFAULT_SCORING_RULE.top8_bonus),
  };
}

export function normalizeOptionalText(value: unknown): string | null {
  if (value == null) return null;
  const str = String(value);
  return str.length > 0 ? str : null;
}

export function isSameRoundScore(
  existing: any,
  next: {
    points: number;
    result: string;
    opponent_name: string | null;
    note: string | null;
  }
): boolean {
  return (
    Number(existing.points ?? 0) === Number(next.points) &&
    existing.result === next.result &&
    normalizeOptionalText(existing.opponent_name) === normalizeOptionalText(next.opponent_name) &&
    normalizeOptionalText(existing.note) === normalizeOptionalText(next.note)
  );
}

export async function runInChunks<T>(
  items: T[],
  chunkSize: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  const size = Math.max(1, chunkSize);
  for (let i = 0; i < items.length; i += size) {
    const chunk = items.slice(i, i + size);
    await Promise.all(chunk.map((item) => worker(item)));
  }
}

export function roundNumber(val: number): number {
  return Math.round(val * 100) / 100;
}

export function pointsForResult(
  result: 'win' | 'draw' | 'loss' | 'bye',
  rule?: unknown
): number {
  const normalized = normalizeScoringRule(rule);
  switch (result) {
    case 'win':
      return normalized.win;
    case 'draw':
      return normalized.draw;
    case 'bye':
      return normalized.bye;
    default:
      return normalized.loss;
  }
}

export interface PlayerSummary {
  id: number;
  documentId: string;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
  avatar_url: string | null;
}

export interface TournamentBreakdown {
  tournament_id: number;
  tournament_document_id: string;
  tournament_name: string;
  tournament_slug: string;
  tournament_status: string;
  tournament_tier: string;
  tournament_format: TournamentFormat;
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

export interface FormatBreakdownStats {
  points: number;
  base_points: number;
  bonus_points: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  win_rate: number;
  tournaments_count: number;
}

export interface LeaderboardEntry {
  rank: number;
  player: PlayerSummary;
  total_points: number;
  base_points: number;
  bonus_points: number;
  tournaments_played: number;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  win_rate: number;
  tournaments: TournamentBreakdown[];
  byFormat: Record<string, FormatBreakdownStats>;
}

export function createEmptyFormatBreakdown(): FormatBreakdownStats {
  return {
    points: 0,
    base_points: 0,
    bonus_points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    byes: 0,
    win_rate: 0,
    tournaments_count: 0,
  };
}

export function formatPlayerSummary(player: any): PlayerSummary {
  return {
    id: player.id,
    documentId: player.documentId,
    name: player.name,
    nickname: player.nickname || null,
    challonge_username: player.challonge_username || null,
    avatar_url: player.avatar?.url || null,
  };
}

export function computeSeasonLeaderboard(
  tournaments: any[],
  scores: any[],
  knownFormats: string[] = ['edison', 'hat']
): LeaderboardEntry[] {
  const tournamentByDocId = new Map<string, any>();
  const allFormatKeys = new Set<string>(['edison', 'hat']);
  for (const fk of knownFormats) {
    allFormatKeys.add(normalizeTournamentFormat(fk));
  }
  for (const t of tournaments) {
    tournamentByDocId.set(t.documentId, t);
    allFormatKeys.add(normalizeTournamentFormat(t.format));
  }

  // Group scores by tournament -> player to compute tournament standings & top 4/8 bonus
  const tournamentPlayerStats = new Map<
    string,
    Map<
      string,
      {
        player: any;
        base_points: number;
        wins: number;
        draws: number;
        losses: number;
        byes: number;
      }
    >
  >();

  for (const score of scores) {
    const tDocId = score.tournament?.documentId;
    const pDocId = score.player?.documentId;
    if (!tDocId || !pDocId || !tournamentByDocId.has(tDocId)) continue;

    if (!tournamentPlayerStats.has(tDocId)) {
      tournamentPlayerStats.set(tDocId, new Map());
    }
    const playerMap = tournamentPlayerStats.get(tDocId)!;
    if (!playerMap.has(pDocId)) {
      playerMap.set(pDocId, {
        player: score.player,
        base_points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        byes: 0,
      });
    }

    const stats = playerMap.get(pDocId)!;
    stats.base_points += Number(score.points || 0);
    if (score.result === 'win') stats.wins += 1;
    else if (score.result === 'draw') stats.draws += 1;
    else if (score.result === 'bye') stats.byes += 1;
    else stats.losses += 1;
  }

  const aggregated = new Map<
    string,
    Omit<LeaderboardEntry, 'rank' | 'win_rate'>
  >();

  for (const [tDocId, playerMap] of tournamentPlayerStats.entries()) {
    const tournament = tournamentByDocId.get(tDocId)!;
    const rule = normalizeScoringRule(tournament.scoring_rule);
    const rankedInTournament = Array.from(playerMap.entries()).sort((a, b) => {
      if (b[1].base_points !== a[1].base_points) {
        return b[1].base_points - a[1].base_points;
      }
      if (b[1].wins !== a[1].wins) {
        return b[1].wins - a[1].wins;
      }
      return String(a[1].player.name).localeCompare(String(b[1].player.name));
    });

    rankedInTournament.forEach(([pDocId, stats], idx) => {
      const placement = idx + 1;
      let bonus = 0;
      if (tournament.status === 'completed') {
        if (placement <= 4 && rule.top4_bonus > 0) {
          bonus = rule.top4_bonus;
        } else if (placement <= 8 && rule.top8_bonus > 0) {
          bonus = rule.top8_bonus;
        }
      }

      const baseRounded = roundNumber(stats.base_points);
      const bonusRounded = roundNumber(bonus);
      const totalTournamentPoints = roundNumber(baseRounded + bonusRounded);
      const fmt = normalizeTournamentFormat(tournament.format);

      if (!aggregated.has(pDocId)) {
        const initialByFormat: Record<string, FormatBreakdownStats> = {};
        for (const fk of allFormatKeys) {
          initialByFormat[fk] = createEmptyFormatBreakdown();
        }
        aggregated.set(pDocId, {
          player: formatPlayerSummary(stats.player),
          total_points: 0,
          base_points: 0,
          bonus_points: 0,
          tournaments_played: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          byes: 0,
          tournaments: [],
          byFormat: initialByFormat,
        });
      }

      const entry = aggregated.get(pDocId)!;
      if (!entry.byFormat[fmt]) {
        entry.byFormat[fmt] = createEmptyFormatBreakdown();
      }
      entry.base_points = roundNumber(entry.base_points + baseRounded);
      entry.bonus_points = roundNumber(entry.bonus_points + bonusRounded);
      entry.total_points = roundNumber(entry.total_points + totalTournamentPoints);
      entry.tournaments_played += 1;
      entry.wins += stats.wins;
      entry.draws += stats.draws;
      entry.losses += stats.losses;
      entry.byes += stats.byes;

      const fmtStats = entry.byFormat[fmt];
      fmtStats.base_points = roundNumber(fmtStats.base_points + baseRounded);
      fmtStats.bonus_points = roundNumber(fmtStats.bonus_points + bonusRounded);
      fmtStats.points = roundNumber(fmtStats.points + totalTournamentPoints);
      fmtStats.tournaments_count += 1;
      fmtStats.wins += stats.wins;
      fmtStats.draws += stats.draws;
      fmtStats.losses += stats.losses;
      fmtStats.byes += stats.byes;

      entry.tournaments.push({
        tournament_id: tournament.id,
        tournament_document_id: tournament.documentId,
        tournament_name: tournament.name,
        tournament_slug: tournament.slug,
        tournament_status: tournament.status,
        tournament_tier: tournament.tier || 'weekly',
        tournament_format: fmt,
        start_date: tournament.start_date,
        base_points: baseRounded,
        bonus_points: bonusRounded,
        points: totalTournamentPoints,
        wins: stats.wins,
        draws: stats.draws,
        losses: stats.losses,
        byes: stats.byes,
        placement: tournament.status === 'completed' ? placement : null,
      });
    });
  }

  const sorted = Array.from(aggregated.values()).sort((a, b) => {
    if (b.total_points !== a.total_points) return b.total_points - a.total_points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.tournaments_played !== a.tournaments_played) {
      return b.tournaments_played - a.tournaments_played;
    }
    return a.player.name.localeCompare(b.player.name);
  });

  return sorted.map((entry, idx) => {
    const matchesPlayed = entry.wins + entry.draws + entry.losses;
    const winRate = matchesPlayed > 0 ? roundNumber((entry.wins / matchesPlayed) * 100) : 0;
    for (const fmtKey of Object.keys(entry.byFormat)) {
      const fs = entry.byFormat[fmtKey];
      const fmtMatches = fs.wins + fs.draws + fs.losses;
      fs.win_rate = fmtMatches > 0 ? roundNumber((fs.wins / fmtMatches) * 100) : 0;
    }
    entry.tournaments.sort((a, b) => {
      const ta = a.start_date ? new Date(a.start_date).getTime() || 0 : 0;
      const tb = b.start_date ? new Date(b.start_date).getTime() || 0 : 0;
      return ta - tb;
    });
    return {
      rank: idx + 1,
      ...entry,
      win_rate: winRate,
    };
  });
}

export function computeSeasonLeaderboardForFormat(
  allTournaments: any[],
  allScores: any[],
  formatFilter: FormatFilter,
  knownFormats: string[] = ['edison', 'hat']
): {
  tournaments: any[];
  scores: any[];
  leaderboard: LeaderboardEntry[];
} {
  const fullLeaderboard = computeSeasonLeaderboard(allTournaments, allScores, knownFormats);
  if (formatFilter === 'all') {
    return {
      tournaments: allTournaments,
      scores: allScores,
      leaderboard: fullLeaderboard,
    };
  }

  const byFormatByPlayer = new Map<string, LeaderboardEntry['byFormat']>();
  for (const item of fullLeaderboard) {
    byFormatByPlayer.set(item.player.documentId, item.byFormat);
  }

  const filteredTournaments = allTournaments.filter(
    (t) => normalizeTournamentFormat(t.format) === formatFilter
  );
  const allowedDocIds = new Set(filteredTournaments.map((t) => t.documentId));
  const filteredScores = allScores.filter((s) => {
    const tDocId = s.tournament?.documentId;
    return Boolean(tDocId && allowedDocIds.has(tDocId));
  });

  const filteredLeaderboard = computeSeasonLeaderboard(
    filteredTournaments,
    filteredScores,
    knownFormats
  ).map((entry) => ({
    ...entry,
    byFormat: byFormatByPlayer.get(entry.player.documentId) ?? entry.byFormat,
  }));

  return {
    tournaments: filteredTournaments,
    scores: filteredScores,
    leaderboard: filteredLeaderboard,
  };
}
