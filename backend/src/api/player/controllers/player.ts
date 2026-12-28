import { factories } from '@strapi/strapi';
import {
  computeSeasonLeaderboard,
  formatPlayerSummary,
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

export default factories.createCoreController('api::player.player', ({ strapi }) => ({
  async history(ctx) {
    const { id } = ctx.params;
    const seasonId = ctx.query.seasonId as string | undefined;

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
    const seasonMap = new Map<string, any>();

    let totalPoints = 0;
    let totalWins = 0;
    let totalDraws = 0;
    let totalLosses = 0;
    let totalByes = 0;

    for (const s of scores) {
      const t = s.tournament;
      if (!t) continue;

      rawTournamentsByDocId.set(t.documentId, t);

      const pts = Number(s.points || 0);
      totalPoints += pts;
      if (s.result === 'win') totalWins += 1;
      else if (s.result === 'draw') totalDraws += 1;
      else if (s.result === 'bye') totalByes += 1;
      else totalLosses += 1;

      if (!tournamentMap.has(t.documentId)) {
        tournamentMap.set(t.documentId, {
          id: t.id,
          documentId: t.documentId,
          name: t.name,
          slug: t.slug,
          start_date: t.start_date,
          status: t.status,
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
        points: Number(s.points || 0),
        result: s.result,
        opponent_name: s.opponent_name || null,
        note: s.note || null,
      });

      if (t.season) {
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
            tournamentIds: new Set<string>(),
          });
        }
        const sEntry = seasonMap.get(sDocId)!;
        sEntry.points = roundNumber(sEntry.points + pts);
        if (s.result === 'win') sEntry.wins += 1;
        else if (s.result === 'draw') sEntry.draws += 1;
        else if (s.result === 'bye') sEntry.byes += 1;
        else sEntry.losses += 1;
        sEntry.tournamentIds.add(t.documentId);
      }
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

          if (tb.bonus_points > 0) {
            totalPoints += tb.bonus_points;
            if (tEntry.season?.documentId && seasonMap.has(tEntry.season.documentId)) {
              const sEntry = seasonMap.get(tEntry.season.documentId)!;
              sEntry.points = roundNumber(sEntry.points + tb.bonus_points);
            }
          }
        }
      }
    }

    const tournaments = Array.from(tournamentMap.values())
      .map((t) => ({
        ...t,
        rounds: t.rounds.sort((a: any, b: any) => a.round_number - b.round_number),
      }))
      .sort((a, b) => {
        const ta = a.start_date ? new Date(a.start_date).getTime() || 0 : 0;
        const tb = b.start_date ? new Date(b.start_date).getTime() || 0 : 0;
        return tb - ta;
      });

    const seasons = Array.from(seasonMap.values()).map(({ tournamentIds, ...rest }) => ({
      ...rest,
      tournaments_played: tournamentIds.size,
    }));

    const matchesPlayed = totalWins + totalDraws + totalLosses;

    return {
      player: {
        ...formatPlayerSummary(player),
        bio: player.bio || null,
      },
      summary: {
        total_points: roundNumber(totalPoints),
        tournaments_played: tournaments.length,
        wins: totalWins,
        draws: totalDraws,
        losses: totalLosses,
        byes: totalByes,
        win_rate: matchesPlayed > 0 ? roundNumber((totalWins / matchesPlayed) * 100) : 0,
      },
      seasons,
      tournaments,
    };
  },
}));
