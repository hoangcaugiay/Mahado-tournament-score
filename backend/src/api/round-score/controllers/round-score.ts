import { factories } from '@strapi/strapi';
import {
  isSameRoundScore,
  normalizeOptionalText,
  runInChunks,
} from '../../../utils/scoring';

interface BulkScoreItem {
  playerId: string;
  round_number: number;
  result: 'win' | 'draw' | 'loss' | 'bye' | null | '';
  points?: number | null;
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
        player: {
          fields: ['documentId'],
        },
      },
      limit: 5000,
    });

    const existingByKey = new Map<string, any>();
    for (const s of existingScores) {
      if (s.player?.documentId) {
        existingByKey.set(`${s.player.documentId}:${s.round_number}`, s);
      }
    }

    const dedupedItems = new Map<string, BulkScoreItem & { roundNum: number }>();
    for (const item of body.scores) {
      const roundNum = Number(item.round_number);
      if (!item.playerId || !Number.isInteger(roundNum) || roundNum < 1) {
        continue;
      }
      const isClear = item.result === null || item.result === '';
      if (!isClear && !Number.isFinite(Number(item.points))) {
        continue;
      }
      dedupedItems.set(`${item.playerId}:${roundNum}`, { ...item, roundNum });
    }

    type ScoreResult = 'win' | 'draw' | 'loss' | 'bye';
    const deleteIds: string[] = [];
    const updateOps: Array<{
      documentId: string;
      data: {
        result: ScoreResult;
        points: number;
        opponent_name: string | null;
        note: string | null;
      };
    }> = [];
    const createOps: Array<{
      tournament: string;
      player: string;
      round_number: number;
      result: ScoreResult;
      points: number;
      opponent_name: string | null;
      note: string | null;
    }> = [];

    for (const [key, item] of dedupedItems.entries()) {
      const existing = existingByKey.get(key);

      if (item.result === null || item.result === '') {
        if (existing) {
          deleteIds.push(existing.documentId);
        }
        continue;
      }

      const pts = Number(item.points);
      const result: ScoreResult =
        item.result === 'win' ||
        item.result === 'draw' ||
        item.result === 'loss' ||
        item.result === 'bye'
          ? item.result
          : 'loss';

      const nextOpponent =
        item.opponent_name !== undefined
          ? normalizeOptionalText(item.opponent_name)
          : existing
            ? normalizeOptionalText(existing.opponent_name)
            : null;
      const nextNote =
        item.note !== undefined
          ? normalizeOptionalText(item.note)
          : existing
            ? normalizeOptionalText(existing.note)
            : null;

      if (existing) {
        if (
          isSameRoundScore(existing, {
            points: pts,
            result,
            opponent_name: nextOpponent,
            note: nextNote,
          })
        ) {
          continue;
        }
        updateOps.push({
          documentId: existing.documentId,
          data: {
            result,
            points: pts,
            opponent_name: nextOpponent,
            note: nextNote,
          },
        });
      } else {
        createOps.push({
          tournament: tournament.documentId,
          player: item.playerId,
          round_number: item.roundNum,
          result,
          points: pts,
          opponent_name: nextOpponent,
          note: nextNote,
        });
      }
    }

    await runInChunks(deleteIds, 20, async (documentId) => {
      await strapi.documents('api::round-score.round-score').delete({ documentId });
    });

    await runInChunks(updateOps, 20, async (op) => {
      await strapi.documents('api::round-score.round-score').update({
        documentId: op.documentId,
        data: op.data,
      });
    });

    await runInChunks(createOps, 20, async (data) => {
      await strapi.documents('api::round-score.round-score').create({ data });
    });

    const latestScores = await strapi.documents('api::round-score.round-score').findMany({
      filters: {
        tournament: { documentId: tournament.documentId },
      },
      fields: ['round_number'],
      sort: ['round_number:desc'],
      limit: 1,
    });

    const maxRound = Number(latestScores[0]?.round_number || 0);
    const nextTotalRounds =
      maxRound > 0
        ? Math.max(tournament.total_rounds || 0, maxRound)
        : tournament.total_rounds || 0;

    if (nextTotalRounds !== (tournament.total_rounds || 0)) {
      await strapi.documents('api::tournament.tournament').update({
        documentId: tournament.documentId,
        data: { total_rounds: nextTotalRounds },
      });
    }

    const created = createOps.length;
    const updated = updateOps.length;
    const deleted = deleteIds.length;

    return {
      message: `Đã lưu bảng điểm thành công (${created} thêm mới, ${updated} cập nhật, ${deleted} đã xóa).`,
      created,
      updated,
      deleted,
      total_rounds: nextTotalRounds,
    };
  },
}));
