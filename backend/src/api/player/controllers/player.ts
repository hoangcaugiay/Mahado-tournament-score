import { factories } from '@strapi/strapi';
import { formatPlayerSummary, roundNumber } from '../../../utils/scoring';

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
    const seasonMap = new Map<string, any>();

    let totalPoints = 0;
    let totalWins = 0;
    let totalDraws = 0;
    let totalLosses = 0;
    let totalByes = 0;

    for (const s of scores) {
      const t = s.tournament;
      if (!t) continue;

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
          points: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          byes: 0,
          rounds: [],
        });
      }

      const tEntry = tournamentMap.get(t.documentId)!;
      tEntry.points = roundNumber(tEntry.points + pts);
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

    const tournaments = Array.from(tournamentMap.values())
      .map((t) => ({
        ...t,
        rounds: t.rounds.sort((a: any, b: any) => a.round_number - b.round_number),
      }))
      .sort((a, b) => new Date(b.start_date).getTime() - new Date(a.start_date).getTime());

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
