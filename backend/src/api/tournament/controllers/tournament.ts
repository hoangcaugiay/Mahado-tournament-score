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
  normalizeTournamentFormat,
} from '../../../utils/scoring';
import { syncParsedChallongeIntoTournament } from '../../../utils/challonge-sync';
import {
  ensureImportedSeasons,
  loadAllTournaments,
  sanitizeImportedScheduleItem,
  ScheduleImportItem,
  ScheduleImportSeasonItem,
} from '../../../utils/import-helpers';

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
      data.format = normalizeTournamentFormat(data.format);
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
    data.format = normalizeTournamentFormat(data.format);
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

  async update(ctx) {
    const body = (ctx.request.body ||= {});
    const data = (body.data ||= {});
    if (data.format !== undefined) {
      data.format = normalizeTournamentFormat(data.format);
    }
    return await super.update(ctx);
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

  async importSchedule(ctx) {
    const body = (ctx.request.body || {}) as {
      seasonId?: string | null;
      overrideSeason?: boolean;
      duplicateMode?: 'skip' | 'update';
      seasons?: ScheduleImportSeasonItem[];
      items?: ScheduleImportItem[];
    };

    const items = Array.isArray(body.items) ? body.items : [];
    const seasons = Array.isArray(body.seasons) ? body.seasons : [];
    if (items.length === 0 && seasons.length === 0) {
      return ctx.badRequest('Danh sách lịch giải cần import đang trống.');
    }

    const duplicateMode = body.duplicateMode === 'update' ? 'update' : 'skip';

    const seasonResult = await ensureImportedSeasons(strapi, {
      seasons,
      items,
      explicitSeasonId: body.seasonId,
      overrideSeason: Boolean(body.overrideSeason),
      duplicateMode,
    });

    if (seasonResult.overrideSeasonMissing) {
      return ctx.badRequest('Mùa giải được chọn để ghi đè không tồn tại hoặc đã bị xóa.');
    }

    const existingTournaments = await loadAllTournaments(strapi);

    const byKey = new Map<string, any>();
    const byChallonge = new Map<string, any>();
    for (const t of existingTournaments) {
      const day = t.start_date ? String(t.start_date).slice(0, 10) : '';
      const key = `${String(t.name || '').trim().toLowerCase()}::${day}`;
      byKey.set(key, t);
      if (t.challonge_slug) {
        byChallonge.set(String(t.challonge_slug).trim().toLowerCase(), t);
      }
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];
    const reportedSeasonErrors = new Set<string>();

    for (let i = 0; i < items.length; i++) {
      const rawItem = items[i];
      const check = sanitizeImportedScheduleItem(rawItem);
      if (!check.valid || !check.data) {
        errors.push(`Dòng ${i + 1}: ${check.error || 'Dữ liệu không hợp lệ.'}`);
        continue;
      }

      const seasonResolution = seasonResult.resolveForItem(rawItem);
      if (seasonResolution.status === 'invalid') {
        const seasonErr = seasonResolution.error || 'Mùa giải không hợp lệ.';
        errors.push(`Dòng ${i + 1}: ${seasonErr}`);
        reportedSeasonErrors.add(seasonErr);
        continue;
      }

      const clean = check.data;
      const seasonDocId = seasonResolution.seasonDocId;
      const day = clean.start_date.slice(0, 10);
      const matchKey = `${clean.name.toLowerCase()}::${day}`;
      const matchSlug = clean.challonge_slug ? clean.challonge_slug.toLowerCase() : '';
      const existing =
        (matchSlug && byChallonge.get(matchSlug)) || byKey.get(matchKey) || null;

      if (existing) {
        if (duplicateMode === 'skip') {
          skipped += 1;
          continue;
        }
        try {
          const updatedDoc = await strapi.documents('api::tournament.tournament').update({
            documentId: existing.documentId,
            data: {
              ...clean,
              scoring_rule: { ...clean.scoring_rule } as Record<string, number>,
              ...(seasonDocId ? { season: seasonDocId } : {}),
            },
          });
          const mergedDoc = updatedDoc || { ...existing, ...clean };
          byKey.set(matchKey, mergedDoc);
          if (matchSlug) byChallonge.set(matchSlug, mergedDoc);
          updated += 1;
        } catch (err: any) {
          errors.push(
            `Dòng ${i + 1}: Không thể cập nhật giải "${clean.name}": ${err?.message || 'Lỗi cơ sở dữ liệu.'}`
          );
        }
      } else {
        try {
          const createdDoc = await strapi.documents('api::tournament.tournament').create({
            data: {
              ...clean,
              scoring_rule: { ...clean.scoring_rule } as Record<string, number>,
              ...(seasonDocId ? { season: seasonDocId } : {}),
            },
          });
          byKey.set(matchKey, createdDoc);
          if (matchSlug) byChallonge.set(matchSlug, createdDoc);
          created += 1;
        } catch (err: any) {
          errors.push(
            `Dòng ${i + 1}: Không thể tạo giải "${clean.name}": ${err?.message || 'Lỗi cơ sở dữ liệu.'}`
          );
        }
      }
    }

    const finalErrors = [
      ...seasonResult.errors.filter((err) => !reportedSeasonErrors.has(err)),
      ...errors,
    ];

    const seasonMsg =
      seasonResult.seasonsCreated > 0
        ? `, tạo mới ${seasonResult.seasonsCreated} mùa giải`
        : '';

    return {
      message: `Import lịch giải hoàn tất: tạo mới ${created}, cập nhật ${updated}, bỏ qua ${skipped}${seasonMsg}${finalErrors.length ? `, lỗi ${finalErrors.length}` : ''}.`,
      created,
      updated,
      skipped,
      seasonsCreated: seasonResult.seasonsCreated,
      createdSeasons: seasonResult.createdSeasons,
      errors: finalErrors,
    };
  },
}));
