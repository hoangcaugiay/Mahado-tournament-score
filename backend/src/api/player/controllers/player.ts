import { factories } from '@strapi/strapi';
import {
  computeSeasonLeaderboard,
  createEmptyFormatBreakdown,
  FormatBreakdownStats,
  formatPlayerSummary,
  normalizeFormatFilter,
  normalizeTournamentFormat,
  roundNumber,
  TournamentBreakdown,
} from '../../../utils/scoring';

async function findEntityByIdentifier(
  strapi: any,
  uid: string,
  idOrDocId: string,
  populate?: any
) {
  const doc = await strapi.documents(uid).findOne({
    documentId: idOrDocId,
    populate,
  });
  if (doc) return doc;

  if (/^\d+$/.test(idOrDocId)) {
    const matches = await strapi.documents(uid).findMany({
      filters: { id: Number(idOrDocId) },
      populate,
      limit: 1,
    });
    if (matches.length > 0) return matches[0];
  }

  return null;
}

function finalizeFormatStats(stats: FormatBreakdownStats): FormatBreakdownStats {
  const matchesPlayed = stats.wins + stats.draws + stats.losses;
  return {
    ...stats,
    points: roundNumber(stats.points),
    base_points: roundNumber(stats.base_points),
    bonus_points: roundNumber(stats.bonus_points),
    win_rate: matchesPlayed > 0 ? roundNumber((stats.wins / matchesPlayed) * 100) : 0,
  };
}

export default factories.createCoreController('api::player.player', ({ strapi }) => ({
  async history(ctx) {
    const { id } = ctx.params;
    const seasonId = ctx.query.seasonId as string | undefined;
    const formatFilter = normalizeFormatFilter(ctx.query.format);

    const player = await findEntityByIdentifier(strapi, 'api::player.player', id, {
      avatar: true,
    });

    if (!player) {
      return ctx.notFound('Không tìm thấy người chơi.');
    }

    const filters: Record<string, any> = {
      player: { documentId: player.documentId },
    };

    if (seasonId) {
      const season =
        (await findEntityByIdentifier(strapi, 'api::season.season', seasonId)) ||
        (
          await strapi.documents('api::season.season').findMany({
            filters: { slug: seasonId },
            limit: 1,
          })
        )[0];

      if (!season) {
        return ctx.notFound('Không tìm thấy mùa giải.');
      }

      filters.tournament = {
        season: { documentId: season.documentId },
      };
    }

    const scores = await strapi.documents('api::round-score.round-score').findMany({
      filters,
      populate: {
        tournament: {
          populate: {
            season: true,
          },
        },
      },
      sort: ['round_number:asc'],
      limit: 5000,
    });

    const tournamentMap = new Map<string, any>();
    const rawTournamentsByDocId = new Map<string, any>();

    for (const s of scores) {
      const t = s.tournament;
      if (!t) continue;

      rawTournamentsByDocId.set(t.documentId, t);

      if (!tournamentMap.has(t.documentId)) {
        tournamentMap.set(t.documentId, {
          id: t.id,
          documentId: t.documentId,
          name: t.name,
          slug: t.slug,
          start_date: t.start_date,
          status: t.status,
          tier: t.tier || 'weekly',
          format: normalizeTournamentFormat(t.format),
          challonge_url: t.challonge_url || null,
          season: t.season
            ? {
                id: t.season.id,
                documentId: t.season.documentId,
                name: t.season.name,
                slug: t.season.slug,
                status: t.season.status,
              }
            : null,
          base_points: 0,
          bonus_points: 0,
          points: 0,
          placement: null,
          wins: 0,
          draws: 0,
          losses: 0,
          byes: 0,
          rounds: [],
        });
      }

      const tEntry = tournamentMap.get(t.documentId)!;
      const pts = Number(s.points || 0);
      tEntry.base_points = roundNumber(tEntry.base_points + pts);
      tEntry.points = tEntry.base_points;
      if (s.result === 'win') tEntry.wins += 1;
      else if (s.result === 'draw') tEntry.draws += 1;
      else if (s.result === 'bye') tEntry.byes += 1;
      else tEntry.losses += 1;

      tEntry.rounds.push({
        id: s.id,
        documentId: s.documentId,
        round_number: s.round_number,
        points: pts,
        result: s.result,
        opponent_name: s.opponent_name || null,
        note: s.note || null,
      });
    }

    // Compute top4/top8 bonuses across all participants in completed tournaments
    const completedTournaments = Array.from(rawTournamentsByDocId.values()).filter(
      (t: any) => t.status === 'completed'
    );

    if (completedTournaments.length > 0) {
      const completedDocIds = completedTournaments.map((t: any) => t.documentId);
      const completedScores = await strapi
        .documents('api::round-score.round-score')
        .findMany({
          filters: {
            tournament: {
              documentId: { $in: completedDocIds },
            },
          },
          populate: {
            player: {
              fields: ['id', 'documentId', 'name', 'nickname', 'challonge_username'],
            },
            tournament: {
              fields: ['documentId'],
            },
          },
          limit: 10000,
        });

      const standings = computeSeasonLeaderboard(completedTournaments, completedScores);
      const playerStanding = standings.find(
        (entry) => entry.player.documentId === player.documentId
      );

      if (playerStanding) {
        const breakdownByTournament = new Map<string, TournamentBreakdown>();
        for (const tb of playerStanding.tournaments) {
          breakdownByTournament.set(tb.tournament_document_id, tb);
        }

        for (const tEntry of tournamentMap.values()) {
          const tb = breakdownByTournament.get(tEntry.documentId);
          if (!tb) continue;
          tEntry.base_points = tb.base_points;
          tEntry.bonus_points = tb.bonus_points;
          tEntry.points = tb.points;
          tEntry.placement = tb.placement;
        }
      }
    }

    const allTournaments = Array.from(tournamentMap.values())
      .map((t) => ({
        ...t,
        rounds: t.rounds.sort((a: any, b: any) => a.round_number - b.round_number),
      }))
      .sort((a, b) => {
        const ta = a.start_date ? new Date(a.start_date).getTime() || 0 : 0;
        const tb = b.start_date ? new Date(b.start_date).getTime() || 0 : 0;
        return tb - ta;
      });

    const formatDocs = await strapi
      .documents('api::tournament-format.tournament-format')
      .findMany({
        sort: ['sort_order:asc', 'id:asc'],
        limit: 200,
      });
    const knownFormats = new Set<string>(['edison', 'hat']);
    for (const f of formatDocs) {
      knownFormats.add(normalizeTournamentFormat(f.slug));
    }
    for (const t of allTournaments) {
      knownFormats.add(normalizeTournamentFormat(t.format));
    }

    // Aggregate per-format summary across all tournaments in scope
    const totalAcc = createEmptyFormatBreakdown();
    const formatAccMap = new Map<string, FormatBreakdownStats>();
    for (const fk of knownFormats) {
      formatAccMap.set(fk, createEmptyFormatBreakdown());
    }

    for (const t of allTournaments) {
      const fmtKey = normalizeTournamentFormat(t.format);
      if (!formatAccMap.has(fmtKey)) {
        formatAccMap.set(fmtKey, createEmptyFormatBreakdown());
      }
      const targetAcc = formatAccMap.get(fmtKey)!;
      for (const acc of [totalAcc, targetAcc]) {
        acc.base_points += Number(t.base_points || 0);
        acc.bonus_points += Number(t.bonus_points || 0);
        acc.points += Number(t.points || 0);
        acc.wins += Number(t.wins || 0);
        acc.draws += Number(t.draws || 0);
        acc.losses += Number(t.losses || 0);
        acc.byes += Number(t.byes || 0);
        acc.tournaments_count += 1;
      }
    }

    const summaryByFormat: Record<string, FormatBreakdownStats> = {
      total: finalizeFormatStats(totalAcc),
    };
    for (const [fk, acc] of formatAccMap.entries()) {
      summaryByFormat[fk] = finalizeFormatStats(acc);
    }

    const visibleTournaments =
      formatFilter === 'all'
        ? allTournaments
        : allTournaments.filter((t) => t.format === formatFilter);

    const seasonMap = new Map<string, any>();
    for (const t of visibleTournaments) {
      if (!t.season) continue;
      const sDocId = t.season.documentId;
      if (!seasonMap.has(sDocId)) {
        seasonMap.set(sDocId, {
          id: t.season.id,
          documentId: t.season.documentId,
          name: t.season.name,
          slug: t.season.slug,
          status: t.season.status,
          points: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          byes: 0,
          tournaments_played: 0,
        });
      }
      const sEntry = seasonMap.get(sDocId)!;
      sEntry.points = roundNumber(sEntry.points + Number(t.points || 0));
      sEntry.wins += Number(t.wins || 0);
      sEntry.draws += Number(t.draws || 0);
      sEntry.losses += Number(t.losses || 0);
      sEntry.byes += Number(t.byes || 0);
      sEntry.tournaments_played += 1;
    }

    const activeStats =
      formatFilter === 'all'
        ? summaryByFormat.total
        : summaryByFormat[formatFilter] || createEmptyFormatBreakdown();

    return {
      player: {
        ...formatPlayerSummary(player),
        bio: player.bio || null,
      },
      format: formatFilter,
      summary: {
        total_points: activeStats.points,
        tournaments_played: activeStats.tournaments_count,
        wins: activeStats.wins,
        draws: activeStats.draws,
        losses: activeStats.losses,
        byes: activeStats.byes,
        win_rate: activeStats.win_rate,
      },
      summaryByFormat,
      seasons: Array.from(seasonMap.values()),
      tournaments: visibleTournaments,
    };
  },
}));
