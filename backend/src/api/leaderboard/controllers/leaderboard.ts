import { computeSeasonLeaderboard } from '../../../utils/scoring';

async function resolveSeason(strapi: any, seasonId?: string) {
  if (seasonId) {
    const byDoc = await strapi.documents('api::season.season').findOne({
      documentId: seasonId,
    });
    if (byDoc) return byDoc;

    if (/^\d+$/.test(seasonId)) {
      const byId = await strapi.documents('api::season.season').findMany({
        filters: { id: Number(seasonId) },
        limit: 1,
      });
      if (byId.length > 0) return byId[0];
    }

    const bySlug = await strapi.documents('api::season.season').findMany({
      filters: { slug: seasonId },
      limit: 1,
    });
    if (bySlug.length > 0) return bySlug[0];

    return null;
  }

  // Default to active season, or latest season by start_date
  const active = await strapi.documents('api::season.season').findMany({
    filters: { status: 'active' },
    sort: ['start_date:desc'],
    limit: 1,
  });
  if (active.length > 0) return active[0];

  const latest = await strapi.documents('api::season.season').findMany({
    sort: ['start_date:desc'],
    limit: 1,
  });
  return latest[0] || null;
}

export default {
  async index(ctx: any) {
    const seasonId = ctx.query.seasonId as string | undefined;
    const season = await resolveSeason(strapi, seasonId);

    if (!season) {
      return {
        season: null,
        stats: {
          total_players: 0,
          total_tournaments: 0,
          completed_tournaments: 0,
          ongoing_tournaments: 0,
          total_matches: 0,
        },
        leaderboard: [],
      };
    }

    const tournaments = await strapi.documents('api::tournament.tournament').findMany({
      filters: {
        season: { documentId: season.documentId },
      },
      sort: ['start_date:asc'],
      limit: 500,
    });

    const tournamentDocIds = tournaments.map((t: any) => t.documentId);
    let scores: any[] = [];

    if (tournamentDocIds.length > 0) {
      scores = await strapi.documents('api::round-score.round-score').findMany({
        filters: {
          tournament: {
            documentId: { $in: tournamentDocIds },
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
    }

    const leaderboard = computeSeasonLeaderboard(tournaments, scores);
    const completedTournaments = tournaments.filter(
      (t: any) => t.status === 'completed'
    ).length;
    const ongoingTournaments = tournaments.filter(
      (t: any) => t.status === 'ongoing'
    ).length;
    const validMatchesCount = scores.filter((s: any) => Boolean(s.player?.documentId)).length;

    return {
      season: {
        id: season.id,
        documentId: season.documentId,
        name: season.name,
        slug: season.slug,
        start_date: season.start_date,
        end_date: season.end_date,
        status: season.status,
        description: season.description || null,
      },
      stats: {
        total_players: leaderboard.length,
        total_tournaments: tournaments.length,
        completed_tournaments: completedTournaments,
        ongoing_tournaments: ongoingTournaments,
        total_matches: validMatchesCount,
      },
      leaderboard,
    };
  },

  async syncVersion() {
    const models = [
      'api::season.season',
      'api::tournament.tournament',
      'api::round-score.round-score',
      'api::player.player',
    ];

    const parts = await Promise.all(
      models.map(async (uid) => {
        const [latest, total] = await Promise.all([
          strapi.documents(uid as any).findMany({
            fields: ['updatedAt'] as any,
            sort: ['updatedAt:desc'] as any,
            limit: 1,
          }),
          strapi.documents(uid as any).count({}),
        ]);
        const ts = latest?.[0]?.updatedAt || '0';
        return `${uid.split('.').pop()}:${total}:${ts}`;
      })
    );

    return {
      version: parts.join('|'),
      checkedAt: new Date().toISOString(),
    };
  },
};
