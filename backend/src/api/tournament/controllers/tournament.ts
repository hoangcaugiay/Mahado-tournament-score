import { factories } from '@strapi/strapi';
import {
  ChallongeSyncError,
  extractChallongeSlug,
  fetchAndParseChallongeTournament,
} from '../../../utils/challonge';
import { normalizeScoringRule } from '../../../utils/scoring';

async function findTournamentByIdentifier(strapi: any, idOrDocId: string) {
  const byDoc = await strapi.documents('api::tournament.tournament').findOne({
    documentId: idOrDocId,
    populate: { season: true },
  });
  if (byDoc) return byDoc;

  if (/^\d+$/.test(idOrDocId)) {
    const matches = await strapi.documents('api::tournament.tournament').findMany({
      filters: { id: Number(idOrDocId) },
      populate: { season: true },
      limit: 1,
    });
    if (matches.length > 0) return matches[0];
  }

  const bySlug = await strapi.documents('api::tournament.tournament').findMany({
    filters: { slug: idOrDocId },
    populate: { season: true },
    limit: 1,
  });
  return bySlug[0] || null;
}

export default factories.createCoreController('api::tournament.tournament', ({ strapi }) => ({
  async importChallonge(ctx) {
    const { id } = ctx.params;
    const body = (ctx.request.body || {}) as {
      challonge_url?: string;
      challonge_slug?: string;
    };

    const tournament = await findTournamentByIdentifier(strapi, id);
    if (!tournament) {
      return ctx.notFound('Không tìm thấy giải đấu.');
    }

    const rawSource =
      body.challonge_slug ||
      body.challonge_url ||
      tournament.challonge_slug ||
      tournament.challonge_url;

    const slug = extractChallongeSlug(rawSource);
    if (!slug) {
      return ctx.badRequest(
        'Giải đấu chưa có challonge_url hoặc challonge_slug hợp lệ. Vui lòng cập nhật link Challonge trước khi đồng bộ.'
      );
    }

    const apiKey = process.env.CHALLONGE_API_KEY?.trim() || '';
    const rule = normalizeScoringRule(tournament.scoring_rule);

    let parsed;
    try {
      parsed = await fetchAndParseChallongeTournament(slug, apiKey, rule);
    } catch (err) {
      if (err instanceof ChallongeSyncError) {
        ctx.status = err.status;
        ctx.body = {
          error: {
            status: err.status,
            name: 'ChallongeSyncError',
            message: err.message,
          },
        };
        return;
      }
      throw err;
    }

    // Load all existing players to match by challonge_username or name/nickname
    const existingPlayers = await strapi.documents('api::player.player').findMany({
      limit: 1000,
    });

    const participantToPlayer = new Map<number, any>();
    let createdPlayers = 0;

    for (const participant of parsed.participants) {
      const displayName = (
        participant.display_name ||
        participant.name ||
        participant.challonge_username ||
        participant.username ||
        `Player ${participant.id}`
      ).trim();
      const username = (
        participant.challonge_username ||
        participant.username ||
        ''
      ).trim();

      const matched = existingPlayers.find((p: any) => {
        if (
          username &&
          p.challonge_username &&
          p.challonge_username.toLowerCase() === username.toLowerCase()
        ) {
          return true;
        }
        if (p.name && p.name.toLowerCase() === displayName.toLowerCase()) {
          return true;
        }
        if (p.nickname && p.nickname.toLowerCase() === displayName.toLowerCase()) {
          return true;
        }
        return false;
      });

      if (matched) {
        participantToPlayer.set(participant.id, matched);
      } else {
        // Ensure unique player name if displayName collides after trimming
        let candidateName = displayName;
        let suffix = 1;
        while (
          existingPlayers.some(
            (p: any) => p.name.toLowerCase() === candidateName.toLowerCase()
          )
        ) {
          suffix += 1;
          candidateName = `${displayName} (${suffix})`;
        }

        const created = await strapi.documents('api::player.player').create({
          data: {
            name: candidateName,
            nickname: username || displayName,
            challonge_username: username || null,
          },
        });
        existingPlayers.push(created);
        participantToPlayer.set(participant.id, created);
        createdPlayers += 1;
      }
    }

    // Load existing scores for this tournament to upsert cleanly
    const existingScores = await strapi.documents('api::round-score.round-score').findMany({
      filters: {
        tournament: { documentId: tournament.documentId },
      },
      populate: {
        player: true,
      },
      limit: 5000,
    });

    const existingScoreKey = new Map<string, any>();
    for (const s of existingScores) {
      if (s.player?.documentId) {
        existingScoreKey.set(`${s.player.documentId}:${s.round_number}`, s);
      }
    }

    let createdScores = 0;
    let updatedScores = 0;

    for (const entry of parsed.entries) {
      const player = participantToPlayer.get(entry.participant.id);
      if (!player) continue;

      const key = `${player.documentId}:${entry.round_number}`;
      const existing = existingScoreKey.get(key);

      if (existing) {
        await strapi.documents('api::round-score.round-score').update({
          documentId: existing.documentId,
          data: {
            points: entry.points,
            result: entry.result,
            opponent_name: entry.opponent_name,
            note: entry.note,
          },
        });
        updatedScores += 1;
      } else {
        const created = await strapi.documents('api::round-score.round-score').create({
          data: {
            tournament: tournament.documentId,
            player: player.documentId,
            round_number: entry.round_number,
            points: entry.points,
            result: entry.result,
            opponent_name: entry.opponent_name,
            note: entry.note,
          },
        });
        existingScoreKey.set(key, created);
        createdScores += 1;
      }
    }

    // Update tournament slug & total_rounds
    const nextTotalRounds = Math.max(tournament.total_rounds || 0, parsed.totalRounds);
    await strapi.documents('api::tournament.tournament').update({
      documentId: tournament.documentId,
      data: {
        challonge_slug: slug,
        ...(body.challonge_url ? { challonge_url: body.challonge_url } : {}),
        total_rounds: nextTotalRounds,
      },
    });

    return {
      message: `Đồng bộ thành công từ Challonge (${slug}): ${createdScores} điểm mới, ${updatedScores} điểm cập nhật, ${createdPlayers} người chơi mới.`,
      challonge_slug: slug,
      tournament_name: parsed.tournamentName,
      participants_count: parsed.participants.length,
      total_rounds: nextTotalRounds,
      created_players: createdPlayers,
      created_scores: createdScores,
      updated_scores: updatedScores,
    };
  },
}));
