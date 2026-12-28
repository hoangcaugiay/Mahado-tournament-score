import { factories } from '@strapi/strapi';
import {
  ChallongeCredentials,
  ChallongeSyncError,
  extractChallongeSlug,
  fetchAndParseChallongeTournament,
  ParsedChallongeTournament,
} from '../../../utils/challonge';
import {
  normalizeScoringRule,
} from '../../../utils/scoring';
import { syncParsedChallongeIntoTournament } from '../../../utils/challonge-sync';

function getChallongeCredentials(): ChallongeCredentials {
  return {
    apiKey: process.env.CHALLONGE_API_KEY?.trim() || '',
    clientId: process.env.CHALLONGE_CLIENT_ID?.trim() || '',
    clientSecret: process.env.CHALLONGE_CLIENT_SECRET?.trim() || '',
  };
}

function respondChallongeError(ctx: any, err: ChallongeSyncError) {
  ctx.status = err.status;
  ctx.body = {
    error: {
      status: err.status,
      name: 'ChallongeSyncError',
      message: err.message,
    },
  };
}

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
  async previewChallonge(ctx) {
    const body = (ctx.request.body || {}) as {
      challonge_url?: string;
      challonge_slug?: string;
      scoring_rule?: any;
    };

    const rawSource = body.challonge_url || body.challonge_slug;
    const slug = extractChallongeSlug(rawSource);
    if (!slug) {
      return ctx.badRequest('Link hoặc slug Challonge không hợp lệ.');
    }

    const rule = normalizeScoringRule(body.scoring_rule);
    let parsed: ParsedChallongeTournament;
    try {
      parsed = await fetchAndParseChallongeTournament(slug, getChallongeCredentials(), rule);
    } catch (err) {
      if (err instanceof ChallongeSyncError) {
        return respondChallongeError(ctx, err);
      }
      throw err;
    }

    return {
      challonge_slug: slug,
      tournament_name: parsed.tournamentName,
      status: parsed.tournamentStatus,
      start_date: parsed.tournamentStartDate,
      participants_count: parsed.participants.length,
      total_rounds: parsed.totalRounds,
      entries_count: parsed.entries.length,
    };
  },

  async create(ctx) {
    const body = (ctx.request.body ||= {});
    const data = (body.data ||= {});

    const rawSource = data.challonge_url || data.challonge_slug;
    const slug = extractChallongeSlug(rawSource);

    if (!slug) {
      const trimmedName = String(data.name || '').trim();
      if (trimmedName.length < 2) {
        return ctx.badRequest('Tên giải đấu phải có ít nhất 2 ký tự hoặc nhập Link Challonge.');
      }
      data.name = trimmedName;
      if (!data.start_date) data.start_date = new Date().toISOString();
      if (!data.status) data.status = 'upcoming';
      if (data.total_rounds == null) data.total_rounds = 0;
      return await super.create(ctx);
    }

    const rule = normalizeScoringRule(data.scoring_rule);
    let parsed: ParsedChallongeTournament;
    try {
      parsed = await fetchAndParseChallongeTournament(slug, getChallongeCredentials(), rule);
    } catch (err) {
      if (err instanceof ChallongeSyncError) {
        return respondChallongeError(ctx, err);
      }
      throw err;
    }

    const resolvedName =
      String(data.name || '').trim() || parsed.tournamentName || slug;
    if (resolvedName.length < 2) {
      return ctx.badRequest('Tên giải đấu từ Challonge phải có ít nhất 2 ký tự.');
    }

    data.name = resolvedName;
    data.challonge_slug = slug;
    data.status = data.status || parsed.tournamentStatus || 'upcoming';
    data.start_date = data.start_date || parsed.tournamentStartDate || new Date().toISOString();
    data.total_rounds = Math.max(Number(data.total_rounds || 0), parsed.totalRounds);

    const created = await strapi.documents('api::tournament.tournament').create({
      data,
      populate: { season: true },
    });

    const syncResult = await syncParsedChallongeIntoTournament(
      strapi,
      created,
      parsed,
      slug,
      data.challonge_url
    );

    const refreshed = await findTournamentByIdentifier(strapi, created.documentId);
    ctx.status = 201;
    return {
      data: refreshed || created,
      meta: {
        sync: syncResult,
      },
    };
  },

  async importChallonge(ctx) {
    const { id } = ctx.params;
    const body = (ctx.request.body || {}) as {
      challonge_url?: string;
      challonge_slug?: string;
      sync_name?: boolean;
    };

    const tournament = await findTournamentByIdentifier(strapi, id);
    if (!tournament) {
      return ctx.notFound('Không tìm thấy giải đấu.');
    }

    const rawSource =
      body.challonge_url ||
      body.challonge_slug ||
      tournament.challonge_url ||
      tournament.challonge_slug;

    const slug = extractChallongeSlug(rawSource);
    if (!slug) {
      return ctx.badRequest(
        'Giải đấu chưa có challonge_url hoặc challonge_slug hợp lệ. Vui lòng cập nhật link Challonge trước khi đồng bộ.'
      );
    }

    const rule = normalizeScoringRule(tournament.scoring_rule);
    let parsed: ParsedChallongeTournament;
    try {
      parsed = await fetchAndParseChallongeTournament(slug, getChallongeCredentials(), rule);
    } catch (err) {
      if (err instanceof ChallongeSyncError) {
        return respondChallongeError(ctx, err);
      }
      throw err;
    }

    return await syncParsedChallongeIntoTournament(
      strapi,
      tournament,
      parsed,
      slug,
      body.challonge_url,
      { syncName: Boolean(body.sync_name) }
    );
  },
}));
