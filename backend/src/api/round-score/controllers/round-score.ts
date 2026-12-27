import { factories } from '@strapi/strapi';

interface BulkScoreItem {
  playerId: string;
  round_number: number;
  result: 'win' | 'draw' | 'loss' | 'bye';
  points: number;
  opponent_name?: string | null;
  note?: string | null;
}

export default factories.createCoreController('api::round-score.round-score', ({ strapi }) => ({
  async bulkUpsert(ctx) {
    const body = (ctx.request.body || {}) as {
      tournamentId?: string;
      scores?: BulkScoreItem[];
    };

    if (!body.tournamentId || !Array.isArray(body.scores)) {
      return ctx.badRequest('Cần cung cấp tournamentId và danh sách scores.');
    }

    const tournament = await strapi.documents('api::tournament.tournament').findOne({
      documentId: body.tournamentId,
    });
    if (!tournament) {
      return ctx.notFound('Không tìm thấy giải đấu.');
    }

    const existingScores = await strapi.documents('api::round-score.round-score').findMany({
      filters: {
        tournament: { documentId: tournament.documentId },
      },
      populate: {
        player: true,
      },
      limit: 5000,
    });

    const existingByKey = new Map<string, any>();
    for (const s of existingScores) {
      if (s.player?.documentId) {
        existingByKey.set(`${s.player.documentId}:${s.round_number}`, s);
      }
    }

    let created = 0;
    let updated = 0;
    let maxRound = tournament.total_rounds || 0;

    for (const item of body.scores) {
      const roundNum = Number(item.round_number);
      const pts = Number(item.points);
      if (!item.playerId || !Number.isInteger(roundNum) || roundNum < 1 || !Number.isFinite(pts)) {
        continue;
      }

      if (roundNum > maxRound) maxRound = roundNum;

      const result = ['win', 'draw', 'loss', 'bye'].includes(item.result)
        ? item.result
        : 'loss';

      const key = `${item.playerId}:${roundNum}`;
      const existing = existingByKey.get(key);

      if (existing) {
        await strapi.documents('api::round-score.round-score').update({
          documentId: existing.documentId,
          data: {
            result,
            points: pts,
            opponent_name: item.opponent_name ?? existing.opponent_name ?? null,
            note: item.note ?? existing.note ?? null,
          },
        });
        updated += 1;
      } else {
        const doc = await strapi.documents('api::round-score.round-score').create({
          data: {
            tournament: tournament.documentId,
            player: item.playerId,
            round_number: roundNum,
            result,
            points: pts,
            opponent_name: item.opponent_name || null,
            note: item.note || null,
          },
        });
        existingByKey.set(key, doc);
        created += 1;
      }
    }

    if (maxRound > (tournament.total_rounds || 0)) {
      await strapi.documents('api::tournament.tournament').update({
        documentId: tournament.documentId,
        data: { total_rounds: maxRound },
      });
    }

    return {
      message: `Đã lưu bảng điểm thành công (${created} thêm mới, ${updated} cập nhật).`,
      created,
      updated,
      total_rounds: maxRound,
    };
  },
}));
