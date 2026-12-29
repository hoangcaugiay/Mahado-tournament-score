import { extractChallongeSlug } from './challonge';
import {
  normalizeScoringRule,
  normalizeTournamentFormat,
  roundNumber,
} from './scoring';

export type ImportedSeasonStatus = 'upcoming' | 'active' | 'ended';

export interface ScheduleImportSeasonItem {
  documentId?: string | null;
  name?: string | null;
  slug?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  status?: string | null;
  description?: string | null;
}

export interface ScheduleImportItem {
  name: string;
  start_date: string;
  tier?: string | null;
  format?: string | null;
  status?: string | null;
  total_rounds?: number | null;
  challonge_url?: string | null;
  challonge_slug?: string | null;
  season?: string | ScheduleImportSeasonItem | null;
  season_slug?: string | null;
  season_start_date?: string | null;
  season_end_date?: string | null;
  season_status?: string | null;
  season_description?: string | null;
  season_meta?: ScheduleImportSeasonItem | null;
  scoring_rule?: unknown;
}

export interface NormalizedSeasonMeta {
  documentId: string | null;
  name: string;
  slug: string | null;
  start_date: string | null;
  end_date: string | null;
  status: ImportedSeasonStatus | null;
  description: string | null;
}

export interface CreatedSeasonSummary {
  documentId: string;
  name: string;
  slug: string;
  status: string;
}

export interface MergedSeasonRegistry {
  entries: NormalizedSeasonMeta[];
  resolveMetaForHint: (hint: NormalizedSeasonMeta | null) => NormalizedSeasonMeta | null;
}

export interface EnsureImportedSeasonsOptions {
  seasons?: ScheduleImportSeasonItem[];
  items?: ScheduleImportItem[];
  explicitSeasonId?: string | null;
  overrideSeason?: boolean;
  duplicateMode?: 'skip' | 'update';
  existingSeasons?: any[];
  pageSize?: number;
}

export interface SeasonResolutionResult {
  seasonDocId: string | null;
  status: 'resolved' | 'default' | 'invalid';
  error?: string;
}

export interface EnsureImportedSeasonsResult {
  allSeasons: any[];
  defaultSeasonDocId: string | null;
  explicitSeasonDocId: string | null;
  overrideActive: boolean;
  overrideSeasonMissing: boolean;
  seasonsCreated: number;
  createdSeasons: CreatedSeasonSummary[];
  seasonsUpdated: number;
  errors: string[];
  resolveForItem: (item: ScheduleImportItem) => SeasonResolutionResult;
}

export interface LeaderboardImportEntry {
  name: string;
  nickname?: string | null;
  challonge_username?: string | null;
  wins: number;
  draws: number;
  losses: number;
  byes?: number;
  total_points: number;
}

export type ImportedTier = 'weekly' | 'monthly' | 'major' | 'fun';
export type ImportedStatus = 'upcoming' | 'ongoing' | 'completed';

export function normalizeImportTier(raw?: unknown): ImportedTier {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'weekly' || val === 'monthly' || val === 'major' || val === 'fun') {
    return val;
  }
  if (val.includes('month')) return 'monthly';
  if (val.includes('major') || val.includes('champ')) return 'major';
  if (val.includes('fun') || val.includes('spec')) return 'fun';
  return 'weekly';
}

export function normalizeImportStatus(raw?: unknown): ImportedStatus {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'upcoming' || val === 'ongoing' || val === 'completed') {
    return val;
  }
  if (val.includes('hoan') || val.includes('ket thuc') || val.includes('done')) return 'completed';
  if (val.includes('dang') || val.includes('live')) return 'ongoing';
  return 'upcoming';
}

export function sanitizeImportedScheduleItem(item: ScheduleImportItem): {
  valid: boolean;
  error?: string;
  data?: {
    name: string;
    start_date: string;
    tier: ImportedTier;
    format: string;
    status: ImportedStatus;
    total_rounds: number;
    challonge_url: string | null;
    challonge_slug: string | null;
    scoring_rule: ReturnType<typeof normalizeScoringRule>;
  };
} {
  const name = String(item?.name || '').trim();
  if (name.length < 2) {
    return { valid: false, error: 'Tên giải đấu phải có ít nhất 2 ký tự.' };
  }
  if (name.length > 255) {
    return { valid: false, error: 'Tên giải đấu không được vượt quá 255 ký tự.' };
  }

  const rawDate = String(item?.start_date || '').trim();
  const parsedIso = parseOptionalIsoDate(rawDate);
  if (!parsedIso) {
    return { valid: false, error: `Ngày giờ không hợp lệ cho giải "${name}".` };
  }

  const rawUrl = item.challonge_url ? String(item.challonge_url).trim() : '';
  const extractedSlug = extractChallongeSlug(rawUrl || item.challonge_slug || '') || null;
  const challongeUrl = rawUrl || (extractedSlug ? `https://challonge.com/${extractedSlug}` : null);
  if (challongeUrl && challongeUrl.length > 255) {
    return { valid: false, error: `Link Challonge cho giải "${name}" vượt quá 255 ký tự.` };
  }
  if (extractedSlug && extractedSlug.length > 255) {
    return { valid: false, error: `Slug Challonge cho giải "${name}" vượt quá 255 ký tự.` };
  }

  const rawRounds = Number(item.total_rounds ?? 0);
  const clampedRounds = Number.isFinite(rawRounds)
    ? Math.min(2147483647, Math.max(0, Math.floor(rawRounds)))
    : 0;

  return {
    valid: true,
    data: {
      name,
      start_date: parsedIso,
      tier: normalizeImportTier(item.tier),
      format: normalizeTournamentFormat(item.format).slice(0, 255),
      status: normalizeImportStatus(item.status),
      total_rounds: clampedRounds,
      challonge_url: challongeUrl,
      challonge_slug: extractedSlug,
      scoring_rule: normalizeScoringRule(item.scoring_rule),
    },
  };
}

export function buildRoundScoresFromStanding(entry: LeaderboardImportEntry): Array<{
  round_number: number;
  result: 'win' | 'draw' | 'loss' | 'bye';
  points: number;
  note: string;
}> {
  const wins = Math.max(0, Math.floor(Number(entry.wins) || 0));
  const draws = Math.max(0, Math.floor(Number(entry.draws) || 0));
  const losses = Math.max(0, Math.floor(Number(entry.losses) || 0));
  const byes = Math.max(0, Math.floor(Number(entry.byes) || 0));
  const targetPoints = roundNumber(Number(entry.total_points) || 0);

  const rows: Array<{
    round_number: number;
    result: 'win' | 'draw' | 'loss' | 'bye';
    points: number;
    note: string;
  }> = [];

  let roundNum = 1;
  for (let i = 0; i < wins; i++) {
    rows.push({ round_number: roundNum++, result: 'win', points: 1, note: 'Import BXH' });
  }
  for (let i = 0; i < draws; i++) {
    rows.push({ round_number: roundNum++, result: 'draw', points: 0.5, note: 'Import BXH' });
  }
  for (let i = 0; i < byes; i++) {
    rows.push({ round_number: roundNum++, result: 'bye', points: 1, note: 'Import BXH' });
  }
  for (let i = 0; i < losses; i++) {
    rows.push({ round_number: roundNum++, result: 'loss', points: 0, note: 'Import BXH' });
  }

  if (rows.length === 0) {
    rows.push({
      round_number: 1,
      result: targetPoints > 0 ? 'win' : 'loss',
      points: targetPoints,
      note: 'Import BXH',
    });
    return rows;
  }

  const baseSum = roundNumber(rows.reduce((sum, r) => sum + r.points, 0));
  const diff = roundNumber(targetPoints - baseSum);
  if (diff !== 0) {
    rows[0].points = roundNumber(rows[0].points + diff);
    rows[0].note = 'Import BXH (đã gồm bonus/điều chỉnh)';
  }

  return rows;
}

function trimOrNull(raw?: unknown): string | null {
  if (raw == null) return null;
  const str = String(raw).trim();
  return str.length > 0 ? str : null;
}

export function normalizeImportSeasonStatus(raw?: unknown): ImportedSeasonStatus {
  const val = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .trim()
    .toLowerCase();

  if (val === 'active' || val === 'ongoing' || val === 'live' || val.includes('dang dien ra')) {
    return 'active';
  }
  if (val === 'ended' || val === 'completed' || val === 'done' || val.includes('ket thuc')) {
    return 'ended';
  }
  if (val === 'upcoming' || val.includes('sap dien ra')) {
    return 'upcoming';
  }
  return 'upcoming';
}

const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;

export function parseOptionalIsoDate(raw?: unknown): string | null {
  if (raw == null) return null;
  if (raw instanceof Date) {
    if (!Number.isFinite(raw.getTime())) return null;
    const utcYear = raw.getUTCFullYear();
    return utcYear >= 1000 && utcYear <= 9999 ? raw.toISOString() : null;
  }
  if (typeof raw !== 'string') return null;

  const str = raw.trim();
  if (!str) return null;

  const match = ISO_DATE_PATTERN.exec(str);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const checkCal = new Date(Date.UTC(year, month - 1, day));
  if (
    checkCal.getUTCFullYear() !== year ||
    checkCal.getUTCMonth() !== month - 1 ||
    checkCal.getUTCDate() !== day
  ) {
    return null;
  }

  const parsedMs = Date.parse(str);
  if (!Number.isFinite(parsedMs)) return null;

  const date = new Date(parsedMs);
  const utcYear = date.getUTCFullYear();
  if (utcYear < 1000 || utcYear > 9999) return null;

  return date.toISOString();
}

export function slugifySeasonName(name: string): string {
  const normalized = String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'season';
}

function buildBoundedSlug(
  baseSlug: string,
  suffixNum: number | null,
  maxLength = 255
): string {
  const safeBase = baseSlug || 'season';
  if (suffixNum == null) {
    return safeBase.slice(0, maxLength).replace(/-+$/g, '') || 'season';
  }
  const suffix = `-${suffixNum}`;
  const maxBaseLen = Math.max(1, maxLength - suffix.length);
  const trimmedBase = safeBase.slice(0, maxBaseLen).replace(/-+$/g, '') || 's';
  return `${trimmedBase}${suffix}`;
}

function normalizeSeasonObject(
  season?: ScheduleImportSeasonItem | null
): NormalizedSeasonMeta | null {
  if (!season || typeof season !== 'object') return null;
  const documentId = trimOrNull(season.documentId);
  const name = trimOrNull(season.name) || '';
  const slug = trimOrNull(season.slug);
  if (!documentId && !name && !slug) return null;

  const rawStatus = trimOrNull(season.status);
  return {
    documentId,
    name,
    slug,
    start_date: parseOptionalIsoDate(season.start_date),
    end_date: parseOptionalIsoDate(season.end_date),
    status: rawStatus ? normalizeImportSeasonStatus(rawStatus) : null,
    description: trimOrNull(season.description),
  };
}

export function extractSeasonMetaFromScheduleItem(
  item: ScheduleImportItem
): NormalizedSeasonMeta | null {
  if (!item || typeof item !== 'object') return null;

  const metaObj =
    item.season_meta && typeof item.season_meta === 'object' ? item.season_meta : null;
  const seasonObj = item.season && typeof item.season === 'object' ? item.season : null;
  const seasonStr = typeof item.season === 'string' ? trimOrNull(item.season) : null;

  const documentId = trimOrNull(metaObj?.documentId) || trimOrNull(seasonObj?.documentId);
  const name =
    trimOrNull(metaObj?.name) || trimOrNull(seasonObj?.name) || seasonStr || '';
  const slug =
    trimOrNull(item.season_slug) ||
    trimOrNull(metaObj?.slug) ||
    trimOrNull(seasonObj?.slug);

  if (!documentId && !name && !slug) return null;

  const rawStatus =
    trimOrNull(metaObj?.status) ||
    trimOrNull(seasonObj?.status) ||
    trimOrNull(item.season_status);

  return {
    documentId,
    name,
    slug,
    start_date:
      parseOptionalIsoDate(metaObj?.start_date) ||
      parseOptionalIsoDate(seasonObj?.start_date) ||
      parseOptionalIsoDate(item.season_start_date),
    end_date:
      parseOptionalIsoDate(metaObj?.end_date) ||
      parseOptionalIsoDate(seasonObj?.end_date) ||
      parseOptionalIsoDate(item.season_end_date),
    status: rawStatus ? normalizeImportSeasonStatus(rawStatus) : null,
    description:
      trimOrNull(metaObj?.description) ||
      trimOrNull(seasonObj?.description) ||
      trimOrNull(item.season_description),
  };
}

export function mergeScheduleSeasonMetadata(
  seasons: ScheduleImportSeasonItem[] = [],
  items: ScheduleImportItem[] = []
): MergedSeasonRegistry {
  const entries: NormalizedSeasonMeta[] = [];
  const byDocId = new Map<string, number>();
  const bySlug = new Map<string, number>();
  const byName = new Map<string, number>();

  const findEntryIndex = (meta: NormalizedSeasonMeta): number => {
    if (meta.documentId && byDocId.has(meta.documentId)) {
      return byDocId.get(meta.documentId)!;
    }
    if (meta.slug) {
      const slugKey = meta.slug.toLowerCase();
      if (bySlug.has(slugKey)) return bySlug.get(slugKey)!;
    }
    if (meta.name) {
      const nameKey = meta.name.toLowerCase();
      if (byName.has(nameKey)) return byName.get(nameKey)!;
    }
    return -1;
  };

  const indexEntry = (idx: number, entry: NormalizedSeasonMeta) => {
    if (entry.documentId) byDocId.set(entry.documentId, idx);
    if (entry.slug) bySlug.set(entry.slug.toLowerCase(), idx);
    if (entry.name) byName.set(entry.name.toLowerCase(), idx);
  };

  const upsertMeta = (meta: NormalizedSeasonMeta | null) => {
    if (!meta) return;
    const existingIdx = findEntryIndex(meta);
    if (existingIdx === -1) {
      const cloned: NormalizedSeasonMeta = { ...meta };
      const idx = entries.length;
      entries.push(cloned);
      indexEntry(idx, cloned);
      return;
    }

    const target = entries[existingIdx];
    if (!target.documentId && meta.documentId) target.documentId = meta.documentId;
    if (!target.name && meta.name) target.name = meta.name;
    if (!target.slug && meta.slug) target.slug = meta.slug;
    if (!target.start_date && meta.start_date) target.start_date = meta.start_date;
    if (!target.end_date && meta.end_date) target.end_date = meta.end_date;
    if (!target.status && meta.status) target.status = meta.status;
    if (!target.description && meta.description) target.description = meta.description;
    indexEntry(existingIdx, target);
  };

  for (const season of seasons) {
    upsertMeta(normalizeSeasonObject(season));
  }
  for (const item of items) {
    upsertMeta(extractSeasonMetaFromScheduleItem(item));
  }

  return {
    entries,
    resolveMetaForHint: (hint: NormalizedSeasonMeta | null) => {
      if (!hint) return null;
      const idx = findEntryIndex(hint);
      return idx >= 0 ? entries[idx] : hint;
    },
  };
}

async function loadAllDocuments(
  strapi: any,
  uid: string,
  options?: { pageSize?: number; sort?: string[] }
): Promise<any[]> {
  const rawPageSize = options?.pageSize;
  const safePageSize = Number.isFinite(rawPageSize)
    ? Math.max(1, Math.floor(Number(rawPageSize)))
    : 200;
  const all: any[] = [];
  let start = 0;

  while (true) {
    const batch = await strapi.documents(uid).findMany({
      start,
      limit: safePageSize,
      ...(options?.sort ? { sort: options.sort } : {}),
    });
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }
    all.push(...batch);
    if (batch.length < safePageSize) {
      break;
    }
    start += batch.length;
  }

  return all;
}

export async function loadAllSeasons(strapi: any, pageSize = 200): Promise<any[]> {
  return loadAllDocuments(strapi, 'api::season.season', {
    pageSize,
    sort: ['start_date:desc'],
  });
}

export async function loadAllTournaments(strapi: any, pageSize = 200): Promise<any[]> {
  return loadAllDocuments(strapi, 'api::tournament.tournament', {
    pageSize,
    sort: ['id:asc'],
  });
}

export function findMatchingSeason(
  seasons: any[],
  hint: { documentId?: string | null; slug?: string | null; name?: string | null }
): any | null {
  const docId = String(hint.documentId || '').trim();
  if (docId) {
    const byDoc = seasons.find((s) => s?.documentId === docId);
    if (byDoc) return byDoc;
  }

  const rawSlug = String(hint.slug || '').trim().toLowerCase();
  if (rawSlug) {
    const normalizedSlug = slugifySeasonName(rawSlug);
    const bySlug = seasons.find((s) => {
      const cand = String(s?.slug || '').trim().toLowerCase();
      return cand !== '' && (cand === rawSlug || cand === normalizedSlug);
    });
    if (bySlug) return bySlug;
  }

  const rawName = String(hint.name || '').trim().toLowerCase();
  if (rawName) {
    const byName = seasons.find(
      (s) => String(s?.name || '').trim().toLowerCase() === rawName
    );
    if (byName) return byName;
  }

  return null;
}

export async function ensureImportedSeasons(
  strapi: any,
  options: EnsureImportedSeasonsOptions
): Promise<EnsureImportedSeasonsResult> {
  const seasonsInput = Array.isArray(options.seasons) ? options.seasons : [];
  const itemsInput = Array.isArray(options.items) ? options.items : [];
  const duplicateMode = options.duplicateMode === 'update' ? 'update' : 'skip';
  const pageSize = options.pageSize ?? 200;

  const allSeasons = Array.isArray(options.existingSeasons)
    ? [...options.existingSeasons]
    : await loadAllSeasons(strapi, pageSize);
  const dbSeasons = [...allSeasons];

  const rawExplicitId = String(options.explicitSeasonId || '').trim();
  const explicitSeason = rawExplicitId
    ? findMatchingSeason(dbSeasons, {
        documentId: rawExplicitId,
        slug: rawExplicitId,
        name: rawExplicitId,
      })
    : null;
  const explicitSeasonDocId: string | null = explicitSeason?.documentId || null;
  const defaultSeasonDocId: string | null =
    explicitSeasonDocId ||
    dbSeasons.find((s: any) => s?.status === 'active')?.documentId ||
    null;

  if (options.overrideSeason && rawExplicitId && !explicitSeasonDocId) {
    const msg = 'Mùa giải được chọn để ghi đè không tồn tại hoặc đã bị xóa.';
    return {
      allSeasons,
      defaultSeasonDocId,
      explicitSeasonDocId: null,
      overrideActive: false,
      overrideSeasonMissing: true,
      seasonsCreated: 0,
      createdSeasons: [],
      seasonsUpdated: 0,
      errors: [msg],
      resolveForItem: () => ({
        seasonDocId: null,
        status: 'invalid',
        error: msg,
      }),
    };
  }

  const overrideActive = Boolean(options.overrideSeason && explicitSeasonDocId);
  if (overrideActive) {
    return {
      allSeasons,
      defaultSeasonDocId,
      explicitSeasonDocId,
      overrideActive: true,
      overrideSeasonMissing: false,
      seasonsCreated: 0,
      createdSeasons: [],
      seasonsUpdated: 0,
      errors: [],
      resolveForItem: () => ({
        seasonDocId: explicitSeasonDocId,
        status: 'resolved',
      }),
    };
  }

  const registry = mergeScheduleSeasonMetadata(seasonsInput, itemsInput);
  const usedSlugs = new Set<string>(
    dbSeasons
      .map((s: any) => String(s?.slug || '').trim().toLowerCase())
      .filter(Boolean)
  );
  let hasActiveSeason = dbSeasons.some((s: any) => s?.status === 'active');

  const createdSeasons: CreatedSeasonSummary[] = [];
  let seasonsUpdated = 0;
  const errors: string[] = [];
  const resolvedEntryDocIds = new Map<NormalizedSeasonMeta, string>();
  const invalidEntryErrors = new Map<NormalizedSeasonMeta, string>();

  // Pass 1: Match existing DB seasons before auto-generating any slugs in this batch
  const unmatchedEntries: NormalizedSeasonMeta[] = [];
  for (const entry of registry.entries) {
    const matched = findMatchingSeason(dbSeasons, {
      documentId: entry.documentId,
      slug: entry.slug,
      name: entry.name,
    });

    if (!matched) {
      unmatchedEntries.push(entry);
      continue;
    }

    if (matched.documentId) {
      resolvedEntryDocIds.set(entry, matched.documentId);
    }

    if (duplicateMode === 'update' && matched.documentId) {
      const patch: Record<string, any> = {};
      if (!matched.start_date && entry.start_date) {
        patch.start_date = entry.start_date;
      }
      if (!matched.end_date && entry.end_date) {
        patch.end_date = entry.end_date;
      }
      if ((!matched.description || !String(matched.description).trim()) && entry.description) {
        patch.description = entry.description;
      }
      if (Object.keys(patch).length > 0) {
        try {
          await strapi.documents('api::season.season').update({
            documentId: matched.documentId,
            data: patch,
          });
          Object.assign(matched, patch);
          seasonsUpdated += 1;
        } catch (err: any) {
          errors.push(
            `Không thể cập nhật mùa giải "${matched.name || entry.name}": ${err?.message || 'Lỗi cơ sở dữ liệu.'}`
          );
        }
      }
    }
  }

  // Reserve all explicit slugs from unmatched entries so auto-slugs never steal them
  const reservedExplicitSlugs = new Set<string>();
  for (const entry of unmatchedEntries) {
    const trimmedName = entry.name.trim();
    if (trimmedName.length >= 2 && trimmedName.length <= 255 && entry.slug) {
      const explicitSlug = buildBoundedSlug(slugifySeasonName(entry.slug), null, 255);
      reservedExplicitSlugs.add(explicitSlug.toLowerCase());
    }
  }

  // Pass 2: Create missing seasons
  for (const entry of unmatchedEntries) {
    const trimmedName = entry.name.trim();
    if (trimmedName.length === 0) {
      const label = entry.slug || entry.documentId || '';
      const msg = label
        ? `Không tìm thấy mùa giải "${label}" và thiếu tên mùa giải để tạo mới.`
        : 'Tên mùa giải phải có ít nhất 2 ký tự.';
      errors.push(msg);
      invalidEntryErrors.set(entry, msg);
      continue;
    }

    if (trimmedName.length < 2) {
      const msg = `Tên mùa giải "${trimmedName}" phải có ít nhất 2 ký tự.`;
      errors.push(msg);
      invalidEntryErrors.set(entry, msg);
      continue;
    }

    if (trimmedName.length > 255) {
      const msg = `Tên mùa giải "${trimmedName.slice(0, 40)}..." không được vượt quá 255 ký tự.`;
      errors.push(msg);
      invalidEntryErrors.set(entry, msg);
      continue;
    }

    const hasExplicitSlug = Boolean(entry.slug);
    const rawBaseSlug = hasExplicitSlug
      ? slugifySeasonName(entry.slug!)
      : slugifySeasonName(trimmedName);
    let candidateSlug = buildBoundedSlug(rawBaseSlug, null, 255);
    let suffix = 2;
    while (
      usedSlugs.has(candidateSlug.toLowerCase()) ||
      (!hasExplicitSlug && reservedExplicitSlugs.has(candidateSlug.toLowerCase()))
    ) {
      candidateSlug = buildBoundedSlug(rawBaseSlug, suffix, 255);
      suffix += 1;
    }

    let nextStatus: ImportedSeasonStatus = entry.status || 'upcoming';
    if (nextStatus === 'active') {
      if (hasActiveSeason) {
        nextStatus = 'upcoming';
      } else {
        hasActiveSeason = true;
      }
    }

    let createdSeason: any;
    try {
      createdSeason = await strapi.documents('api::season.season').create({
        data: {
          name: trimmedName,
          slug: candidateSlug,
          start_date: entry.start_date || null,
          end_date: entry.end_date || null,
          status: nextStatus,
          description: entry.description || null,
        },
      });
    } catch (err: any) {
      const msg = `Không thể tạo mùa giải "${trimmedName}": ${err?.message || 'Lỗi cơ sở dữ liệu.'}`;
      errors.push(msg);
      invalidEntryErrors.set(entry, msg);
      continue;
    }

    const registeredSeason = createdSeason || {
      documentId: '',
      name: trimmedName,
      slug: candidateSlug,
      start_date: entry.start_date || null,
      end_date: entry.end_date || null,
      status: nextStatus,
      description: entry.description || null,
    };

    allSeasons.push(registeredSeason);
    const registeredSlug = String(registeredSeason.slug || candidateSlug).trim();
    if (registeredSlug) {
      usedSlugs.add(registeredSlug.toLowerCase());
    }
    if (registeredSeason.documentId) {
      resolvedEntryDocIds.set(entry, registeredSeason.documentId);
      createdSeasons.push({
        documentId: registeredSeason.documentId,
        name: registeredSeason.name || trimmedName,
        slug: registeredSlug || candidateSlug,
        status: registeredSeason.status || nextStatus,
      });
    }
  }

  return {
    allSeasons,
    defaultSeasonDocId,
    explicitSeasonDocId,
    overrideActive: false,
    overrideSeasonMissing: false,
    seasonsCreated: createdSeasons.length,
    createdSeasons,
    seasonsUpdated,
    errors,
    resolveForItem: (item: ScheduleImportItem): SeasonResolutionResult => {
      const hint = extractSeasonMetaFromScheduleItem(item);
      if (!hint) {
        return {
          seasonDocId: defaultSeasonDocId,
          status: 'default',
        };
      }

      const merged = registry.resolveMetaForHint(hint);
      if (merged && invalidEntryErrors.has(merged)) {
        return {
          seasonDocId: null,
          status: 'invalid',
          error: invalidEntryErrors.get(merged),
        };
      }

      if (merged && resolvedEntryDocIds.has(merged)) {
        return {
          seasonDocId: resolvedEntryDocIds.get(merged) || null,
          status: 'resolved',
        };
      }

      const matched = findMatchingSeason(dbSeasons, hint);
      if (matched?.documentId) {
        return {
          seasonDocId: matched.documentId,
          status: 'resolved',
        };
      }

      return {
        seasonDocId: defaultSeasonDocId,
        status: 'default',
      };
    },
  };
}
