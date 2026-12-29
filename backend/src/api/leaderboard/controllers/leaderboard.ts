import {
  computeSeasonLeaderboardForFormat,
  normalizeFormatFilter,
  normalizeTournamentFormat,
  runInChunks,
} from '../../../utils/scoring';
import { loadAllPlayers, normalizePlayerIdentity } from '../../../utils/challonge-sync';
import {
  buildRoundScoresFromStanding,
  LeaderboardImportEntry,
} from '../../../utils/import-helpers';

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
    const format = normalizeFormatFilter(ctx.query.format);
    const season = await resolveSeason(strapi, seasonId);

    if (!season) {
      return {
        format,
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

    const [allTournaments, formatDocs] = await Promise.all([
      strapi.documents('api::tournament.tournament').findMany({
        filters: {
          season: { documentId: season.documentId },
        },
        sort: ['start_date:asc'],
        limit: 500,
      }),
      strapi.documents('api::tournament-format.tournament-format').findMany({
        sort: ['sort_order:asc', 'id:asc'],
        limit: 200,
      }),
    ]);

    const knownFormats = formatDocs.map((f: any) => String(f.slug || ''));

    const tournamentDocIds = allTournaments.map((t: any) => t.documentId);
    let allScores: any[] = [];

    if (tournamentDocIds.length > 0) {
      allScores = await strapi.documents('api::round-score.round-score').findMany({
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

    const {
      tournaments: filteredTournaments,
      scores: filteredScores,
      leaderboard,
    } = computeSeasonLeaderboardForFormat(allTournaments, allScores, format, knownFormats);

    const completedTournaments = filteredTournaments.filter(
      (t: any) => t.status === 'completed'
    ).length;
    const ongoingTournaments = filteredTournaments.filter(
      (t: any) => t.status === 'ongoing'
    ).length;
    const validMatchesCount = filteredScores.filter((s: any) => Boolean(s.player?.documentId)).length;

    return {
      format,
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
        total_tournaments: filteredTournaments.length,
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
      'api::tournament-format.tournament-format',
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

  async importLeaderboard(ctx: any) {
    const body = (ctx.request.body || {}) as {
      seasonId?: string | null;
      format?: string | null;
      tournamentName?: string | null;
      entries?: LeaderboardImportEntry[];
    };

    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (entries.length === 0) {
      return ctx.badRequest('Danh sách người chơi cần import đang trống.');
    }

    const season = await resolveSeason(strapi, body.seasonId || undefined);
    if (!season) {
      return ctx.badRequest('Vui lòng tạo ít nhất 1 mùa giải trước khi import bảng xếp hạng.');
    }

    const format = normalizeTournamentFormat(body.format);
    const allPlayers = await loadAllPlayers(strapi);
    const createdPlayers: string[] = [];

    const validEntries = entries
      .map((e) => ({
        ...e,
        name: String(e?.name || '').trim(),
      }))
      .filter((e) => e.name.length > 0);

    if (validEntries.length === 0) {
      return ctx.badRequest('Không có dòng nào có tên người chơi hợp lệ.');
    }

    const nowDateLabel = new Date().toISOString().slice(0, 10);
    const snapshotName =
      String(body.tournamentName || '').trim() ||
      `Import BXH (${format.toUpperCase()} · ${nowDateLabel})`;

    let maxRounds = 1;
    const preparedRows: Array<{
      playerDocId: string;
      scores: ReturnType<typeof buildRoundScoresFromStanding>;
    }> = [];

    for (const entry of validEntries) {
      const normName = normalizePlayerIdentity(entry.name);
      const normUsername = normalizePlayerIdentity(entry.challonge_username);

      let player =
        (normUsername
          ? allPlayers.find(
              (p) => normalizePlayerIdentity(p.challonge_username) === normUsername
            )
          : null) ||
        allPlayers.find(
          (p) =>
            normalizePlayerIdentity(p.name) === normName ||
            normalizePlayerIdentity(p.nickname) === normName
        );

      if (!player) {
        player = await strapi.documents('api::player.player').create({
          data: {
            name: entry.name,
            nickname: entry.nickname ? String(entry.nickname).trim() : null,
            challonge_username: entry.challonge_username
              ? String(entry.challonge_username).trim()
              : null,
          },
        });
        allPlayers.push(player);
        createdPlayers.push(entry.name);
      }

      const scores = buildRoundScoresFromStanding(entry);
      if (scores.length > maxRounds) maxRounds = scores.length;
      preparedRows.push({
        playerDocId: player.documentId,
        scores,
      });
    }

    const tournament = await strapi.documents('api::tournament.tournament').create({
      data: {
        name: snapshotName,
        start_date: new Date().toISOString(),
        status: 'completed',
        tier: 'weekly',
        format,
        total_rounds: maxRounds,
        season: season.documentId,
      },
    });

    const flatScores: Array<{
      playerDocId: string;
      round_number: number;
      result: 'win' | 'draw' | 'loss' | 'bye';
      points: number;
      note: string;
    }> = [];
    for (const item of preparedRows) {
      for (const s of item.scores) {
        flatScores.push({
          playerDocId: item.playerDocId,
          ...s,
        });
      }
    }

    await runInChunks(flatScores, 20, async (row) => {
      await strapi.documents('api::round-score.round-score').create({
        data: {
          tournament: tournament.documentId,
          player: row.playerDocId,
          round_number: row.round_number,
          result: row.result,
          points: row.points,
          note: row.note,
        },
      });
    });

    return {
      message: `Đã import bảng xếp hạng (${validEntries.length} người chơi, tạo mới ${createdPlayers.length} người chơi) vào giải "${tournament.name}".`,
      tournamentDocumentId: tournament.documentId,
      tournamentName: tournament.name,
      playersCount: validEntries.length,
      createdPlayersCount: createdPlayers.length,
      scoresCount: flatScores.length,
    };
  },
};
