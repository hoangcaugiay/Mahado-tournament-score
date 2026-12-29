import type { LeaderboardResponse, Season, SeasonStatus, Tournament } from '../types/index.ts';
import { fromVnDateAndTime, toVnDateKey, toVnTimeString } from './calendar.ts';
import { extractChallongeSlug, normalizeTier, normalizeTournamentFormat } from './format.ts';

export interface ExportedSeasonMeta {
  name: string;
  slug: string | null;
  start_date: string | null;
  end_date: string | null;
  status: SeasonStatus;
  description: string | null;
}

export interface ParsedScheduleImportRow {
  rowIndex: number;
  name: string;
  dateKey: string;
  timeStr: string;
  start_date: string;
  tier: string;
  format: string;
  status: string;
  total_rounds: number;
  challonge_url: string | null;
  challonge_slug: string | null;
  season: string | null;
  season_slug?: string | null;
  season_meta?: ExportedSeasonMeta | null;
  valid: boolean;
  error?: string;
}

export interface ParsedLeaderboardImportRow {
  rowIndex: number;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
  wins: number;
  draws: number;
  losses: number;
  byes: number;
  total_points: number;
  valid: boolean;
  error?: string;
}

function escapeCsvCell(value: unknown): string {
  const str = value == null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n');
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const cleaned = String(text || '').replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell);
      matrix.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell);
      matrix.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    matrix.push(currentRow);
  }

  const nonEmpty = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmpty[0].map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  for (let r = 1; r < nonEmpty.length; r++) {
    const rowArr = nonEmpty[r];
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (headers[c]) {
        obj[headers[c]] = (rowArr[c] ?? '').trim();
      }
    }
    rows.push(obj);
  }

  return { headers, rows };
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeHeaderKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function pickField(record: Record<string, unknown>, aliases: string[]): string {
  const normalizedEntries = new Map<string, unknown>();
  for (const [k, v] of Object.entries(record)) {
    normalizedEntries.set(normalizeHeaderKey(k), v);
  }
  for (const alias of aliases) {
    const normAlias = normalizeHeaderKey(alias);
    const val = normalizedEntries.get(normAlias);
    if (val != null && typeof val !== 'object' && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

function normalizeExplicitSeasonStatus(raw?: unknown): SeasonStatus | null {
  if (raw == null || typeof raw === 'object') return null;
  const s = normalizeHeaderKey(String(raw));
  if (!s) return null;
  if (s === 'active' || s === 'ongoing' || s.includes('dang_dien_ra')) return 'active';
  if (s === 'ended' || s === 'completed' || s.includes('ket_thuc')) return 'ended';
  if (s === 'upcoming' || s.includes('sap_dien_ra')) return 'upcoming';
  return 'upcoming';
}

function parseSeasonDateValue(raw: unknown, bound: 'start' | 'end'): string | null {
  if (raw == null || typeof raw === 'object') return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (ymd) {
    const dateKey = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    return fromVnDateAndTime(dateKey, bound === 'start' ? '00:00' : '23:59');
  }

  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmy) {
    const dateKey = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    return fromVnDateAndTime(dateKey, bound === 'start' ? '00:00' : '23:59');
  }

  if (trimmed.includes('T') || /\d{1,2}:\d{2}/.test(trimmed)) {
    const ms = Date.parse(trimmed);
    if (Number.isFinite(ms)) {
      return new Date(ms).toISOString();
    }
  }

  return null;
}

function findMatchingSeason(
  target: Partial<Season> | null | undefined,
  seasons: Season[] | undefined
): Season | null {
  if (!target || !seasons || seasons.length === 0) return null;
  const targetDocId = String(target.documentId || '').trim();
  const targetSlug = String(target.slug || '').trim().toLowerCase();
  const targetName = String(target.name || '').trim().toLowerCase();

  if (targetDocId) {
    const byDoc = seasons.find((s) => s.documentId === targetDocId);
    if (byDoc) return byDoc;
  }
  if (targetSlug) {
    const bySlug = seasons.find((s) => String(s.slug || '').trim().toLowerCase() === targetSlug);
    if (bySlug) return bySlug;
  }
  if (targetName) {
    const byName = seasons.find((s) => String(s.name || '').trim().toLowerCase() === targetName);
    if (byName) return byName;
  }
  return null;
}

function resolveTournamentSeason(tournament: Tournament, seasons?: Season[]): Season | null {
  const rawSeason = tournament.season || null;
  if (!rawSeason) return null;
  const matched = findMatchingSeason(rawSeason, seasons);
  if (!matched) return rawSeason;

  const rawDesc =
    rawSeason.description != null && String(rawSeason.description).trim() !== ''
      ? rawSeason.description
      : null;
  const matchedDesc =
    matched.description != null && String(matched.description).trim() !== ''
      ? matched.description
      : null;

  return {
    ...matched,
    ...rawSeason,
    name: (rawSeason.name || matched.name || '').trim(),
    slug: (rawSeason.slug || matched.slug || '').trim(),
    start_date: rawSeason.start_date || matched.start_date || null,
    end_date: rawSeason.end_date || matched.end_date || null,
    status: rawSeason.status || matched.status || 'upcoming',
    description: rawDesc || matchedDesc,
  };
}

function toExportedSeasonMeta(season: Season): ExportedSeasonMeta | null {
  const name = String(season?.name || '').trim();
  if (!name) return null;
  return {
    name,
    slug: String(season.slug || '').trim() || null,
    start_date: season.start_date || null,
    end_date: season.end_date || null,
    status: normalizeExplicitSeasonStatus(season.status) || 'upcoming',
    description:
      season.description != null && String(season.description).trim() !== ''
        ? String(season.description).trim()
        : null,
  };
}

function mergeExportedSeasonMeta(
  registry: ExportedSeasonMeta[],
  incoming: ExportedSeasonMeta | null
) {
  if (!incoming || !incoming.name) return;
  const normSlug = incoming.slug ? incoming.slug.toLowerCase() : '';
  const normName = incoming.name.toLowerCase();

  const existing = registry.find(
    (s) =>
      (normSlug && s.slug && s.slug.toLowerCase() === normSlug) ||
      s.name.toLowerCase() === normName
  );
  if (!existing) {
    registry.push({ ...incoming });
    return;
  }
  if (!existing.slug && incoming.slug) existing.slug = incoming.slug;
  if (!existing.start_date && incoming.start_date) existing.start_date = incoming.start_date;
  if (!existing.end_date && incoming.end_date) existing.end_date = incoming.end_date;
  if (!existing.description && incoming.description) existing.description = incoming.description;
  if (existing.status === 'upcoming' && incoming.status !== 'upcoming') {
    existing.status = incoming.status;
  }
}

function parseFlexibleDateAndTime(
  rawDate: string,
  rawTime: string
): { dateKey: string; timeStr: string; iso: string } | null {
  const d = rawDate.trim();
  const t = rawTime.trim() || '20:00';
  if (!d) return null;

  // Full ISO datetime
  if (d.includes('T') || (d.length > 10 && !Number.isNaN(Date.parse(d)))) {
    const isoDate = new Date(d);
    if (!Number.isNaN(isoDate.getTime())) {
      const iso = isoDate.toISOString();
      return {
        dateKey: toVnDateKey(iso),
        timeStr: toVnTimeString(iso) || '20:00',
        iso,
      };
    }
  }

  let dateKey = '';
  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(d);
  if (ymd) {
    dateKey = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  } else {
    // DD/MM/YYYY or DD-MM-YYYY
    const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(d);
    if (dmy) {
      dateKey = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
  }

  if (!dateKey) return null;

  const hmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(t);
  const timeStr = hmMatch ? `${hmMatch[1].padStart(2, '0')}:${hmMatch[2]}` : '20:00';
  const iso = fromVnDateAndTime(dateKey, timeStr);
  if (!iso) return null;

  return { dateKey, timeStr, iso };
}

function normalizeImportedStatusClient(raw: string): string {
  const s = normalizeHeaderKey(raw);
  if (s === 'completed' || s.includes('ket_thuc') || s.includes('hoan_thanh')) return 'completed';
  if (s === 'ongoing' || s.includes('dang_dien_ra') || s === 'live') return 'ongoing';
  return 'upcoming';
}

function normalizeImportedTierClient(raw: string): string {
  const s = normalizeHeaderKey(raw);
  if (s === 'monthly' || s.includes('month')) return 'monthly';
  if (s === 'major' || s.includes('champ')) return 'major';
  if (s === 'fun' || s.includes('spec')) return 'fun';
  return normalizeTier(s);
}

// ===== SCHEDULE EXPORT & IMPORT =====

export function exportScheduleToCsv(
  tournaments: Tournament[],
  options?: { seasons?: Season[] }
): string {
  const headers = [
    'Tên giải đấu',
    'Ngày (UTC+7)',
    'Giờ (UTC+7)',
    'Mùa giải',
    'Ngạch',
    'Format',
    'Trạng thái',
    'Số round',
    'Link Challonge',
    'Slug mùa giải',
    'Ngày bắt đầu mùa',
    'Ngày kết thúc mùa',
    'Trạng thái mùa',
    'Mô tả mùa giải',
  ];

  const rows = tournaments.map((t) => {
    const season = resolveTournamentSeason(t, options?.seasons);
    return [
      t.name || '',
      toVnDateKey(t.start_date) || '',
      toVnTimeString(t.start_date) || '',
      season?.name || '',
      normalizeTier(t.tier),
      normalizeTournamentFormat(t.format),
      t.status || 'upcoming',
      Number(t.total_rounds || 0),
      t.challonge_url || '',
      season?.slug || '',
      season?.start_date || '',
      season?.end_date || '',
      season ? normalizeExplicitSeasonStatus(season.status) || 'upcoming' : '',
      season?.description || '',
    ];
  });

  return buildCsv(headers, rows);
}

export function exportScheduleToJson(
  tournaments: Tournament[],
  meta?: { seasonName?: string; season?: Season | null; seasons?: Season[] }
): string {
  const lookupSeasons: Season[] = [
    ...(meta?.season ? [meta.season] : []),
    ...(meta?.seasons || []),
  ];
  const exportedSeasons: ExportedSeasonMeta[] = [];

  const mappedTournaments = tournaments.map((t) => {
    const resolvedSeason = resolveTournamentSeason(t, lookupSeasons);
    if (resolvedSeason) {
      mergeExportedSeasonMeta(exportedSeasons, toExportedSeasonMeta(resolvedSeason));
    }
    return {
      name: t.name,
      date: toVnDateKey(t.start_date) || null,
      time: toVnTimeString(t.start_date) || null,
      start_date: t.start_date || null,
      season: resolvedSeason?.name || t.season?.name || null,
      season_slug: resolvedSeason?.slug || t.season?.slug || null,
      tier: normalizeTier(t.tier),
      format: normalizeTournamentFormat(t.format),
      status: t.status || 'upcoming',
      total_rounds: Number(t.total_rounds || 0),
      challonge_url: t.challonge_url || null,
      challonge_slug: t.challonge_slug || null,
    };
  });

  if (meta?.season) {
    mergeExportedSeasonMeta(exportedSeasons, toExportedSeasonMeta(meta.season));
  } else if (meta?.seasons) {
    for (const s of meta.seasons) {
      mergeExportedSeasonMeta(exportedSeasons, toExportedSeasonMeta(s));
    }
  }

  const payload = {
    type: 'mahado_schedule',
    version: 1,
    exportedAt: new Date().toISOString(),
    seasonName: meta?.seasonName || meta?.season?.name || null,
    seasons: exportedSeasons,
    tournaments: mappedTournaments,
  };
  return JSON.stringify(payload, null, 2);
}

function formatIcsUtc(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function exportScheduleToIcs(tournaments: Tournament[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mahado Score//Tournament Calendar//VI',
    'CALSCALE:GREGORIAN',
  ];

  for (const t of tournaments) {
    if (!t.start_date) continue;
    const startMs = Date.parse(t.start_date);
    if (!Number.isFinite(startMs)) continue;
    const endIso = new Date(startMs + 2 * 60 * 60 * 1000).toISOString();
    const uid = `${t.documentId || t.id || t.slug}@mahado.score`;
    const descParts = [
      `Format: ${normalizeTournamentFormat(t.format).toUpperCase()}`,
      `Ngạch: ${normalizeTier(t.tier)}`,
      t.season?.name ? `Mùa giải: ${t.season.name}` : '',
      t.challonge_url ? `Challonge: ${t.challonge_url}` : '',
    ].filter(Boolean);

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${formatIcsUtc(new Date().toISOString())}`);
    lines.push(`DTSTART:${formatIcsUtc(t.start_date)}`);
    lines.push(`DTEND:${formatIcsUtc(endIso)}`);
    lines.push(`SUMMARY:${escapeIcsText(t.name)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`);
    if (t.challonge_url) {
      lines.push(`URL:${t.challonge_url}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function buildScheduleTemplateCsv(): string {
  return buildCsv(
    [
      'Tên giải đấu',
      'Ngày (UTC+7)',
      'Giờ (UTC+7)',
      'Mùa giải',
      'Ngạch',
      'Format',
      'Trạng thái',
      'Số round',
      'Link Challonge',
    ],
    [
      [
        'Edison Weekly #1',
        '2027-01-10',
        '14:30',
        '',
        'weekly',
        'edison',
        'upcoming',
        '',
        '',
      ],
      [
        'HAT Monthly Cup #1',
        '2027-01-24',
        '19:30',
        '',
        'monthly',
        'hat',
        'upcoming',
        '4',
        'https://challonge.com/example_slug',
      ],
    ]
  );
}

interface SeasonMetaDraft {
  name: string;
  slug: string | null;
  start_date: string | null;
  end_date: string | null;
  status: SeasonStatus | null;
  description: string | null;
  hasRichMeta: boolean;
}

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function extractSeasonHintFromTopLevelItem(rec: Record<string, unknown>): SeasonMetaDraft | null {
  const name = pickField(rec, ['name', 'ten', 'ten_mua_giai', 'mua_giai', 'season']);
  const slug = pickField(rec, ['slug', 'season_slug']) || null;
  if (!name && !slug) return null;
  return {
    name,
    slug,
    start_date: parseSeasonDateValue(
      pickField(rec, ['start_date', 'ngay_bat_dau', 'ngay_bat_dau_mua']),
      'start'
    ),
    end_date: parseSeasonDateValue(
      pickField(rec, ['end_date', 'ngay_ket_thuc', 'ngay_ket_thuc_mua']),
      'end'
    ),
    status: normalizeExplicitSeasonStatus(
      pickField(rec, ['status', 'trang_thai', 'trang_thai_mua'])
    ),
    description: pickField(rec, ['description', 'mo_ta', 'mo_ta_mua_giai']) || null,
    hasRichMeta: true,
  };
}

function extractSeasonHintFromRow(rec: Record<string, unknown>): SeasonMetaDraft | null {
  const seasonObj = asPlainRecord(rec.season);
  const seasonMetaObj = asPlainRecord(rec.season_meta);

  const name =
    pickField(rec, ['mua_giai', 'season', 'season_name', 'ten_mua_giai']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['name', 'ten', 'ten_mua_giai']) : '') ||
    (seasonObj ? pickField(seasonObj, ['name', 'ten', 'ten_mua_giai']) : '');

  const slug =
    pickField(rec, ['slug_mua_giai', 'season_slug']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['slug', 'season_slug']) : '') ||
    (seasonObj ? pickField(seasonObj, ['slug', 'season_slug']) : '') ||
    null;

  if (!name && !slug) return null;

  const startRaw =
    pickField(rec, ['ngay_bat_dau_mua', 'season_start_date']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['start_date', 'ngay_bat_dau']) : '') ||
    (seasonObj ? pickField(seasonObj, ['start_date', 'ngay_bat_dau']) : '');
  const endRaw =
    pickField(rec, ['ngay_ket_thuc_mua', 'season_end_date']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['end_date', 'ngay_ket_thuc']) : '') ||
    (seasonObj ? pickField(seasonObj, ['end_date', 'ngay_ket_thuc']) : '');
  const statusRaw =
    pickField(rec, ['trang_thai_mua', 'season_status']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['status', 'trang_thai']) : '') ||
    (seasonObj ? pickField(seasonObj, ['status', 'trang_thai']) : '');
  const description =
    pickField(rec, ['mo_ta_mua_giai', 'season_description']) ||
    (seasonMetaObj ? pickField(seasonMetaObj, ['description', 'mo_ta']) : '') ||
    (seasonObj ? pickField(seasonObj, ['description', 'mo_ta']) : '') ||
    null;

  const start_date = parseSeasonDateValue(startRaw, 'start');
  const end_date = parseSeasonDateValue(endRaw, 'end');
  const status = normalizeExplicitSeasonStatus(statusRaw);
  const hasRichMeta = Boolean(
    slug || start_date || end_date || status !== null || description || seasonMetaObj || seasonObj
  );

  return {
    name,
    slug,
    start_date,
    end_date,
    status,
    description,
    hasRichMeta,
  };
}

function mergeSeasonDraft(registry: SeasonMetaDraft[], hint: SeasonMetaDraft | null) {
  if (!hint || (!hint.name && !hint.slug)) return;
  const normSlug = hint.slug ? hint.slug.toLowerCase() : '';
  const normName = hint.name ? hint.name.toLowerCase() : '';

  const existing = registry.find(
    (d) =>
      (normSlug && d.slug && d.slug.toLowerCase() === normSlug) ||
      (normName && d.name && d.name.toLowerCase() === normName)
  );
  if (!existing) {
    registry.push({ ...hint });
    return;
  }
  if (!existing.name && hint.name) existing.name = hint.name;
  if (!existing.slug && hint.slug) existing.slug = hint.slug;
  if (!existing.start_date && hint.start_date) existing.start_date = hint.start_date;
  if (!existing.end_date && hint.end_date) existing.end_date = hint.end_date;
  if (existing.status === null && hint.status !== null) existing.status = hint.status;
  if (!existing.description && hint.description) existing.description = hint.description;
  if (hint.hasRichMeta) existing.hasRichMeta = true;
}

function findSeasonDraft(
  registry: SeasonMetaDraft[],
  hint: SeasonMetaDraft | null
): SeasonMetaDraft | null {
  if (!hint) return null;
  const normSlug = hint.slug ? hint.slug.toLowerCase() : '';
  const normName = hint.name ? hint.name.toLowerCase() : '';
  return (
    registry.find(
      (d) =>
        (normSlug && d.slug && d.slug.toLowerCase() === normSlug) ||
        (normName && d.name && d.name.toLowerCase() === normName)
    ) || null
  );
}

export function parseScheduleImportContent(
  content: string,
  filename = ''
): { rows: ParsedScheduleImportRow[]; seasons?: ExportedSeasonMeta[]; error?: string } {
  const trimmed = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { rows: [], error: 'File import đang trống.' };
  }

  let rawObjects: Record<string, unknown>[] = [];
  let rawSeasons: Record<string, unknown>[] = [];
  const looksLikeJson =
    filename.toLowerCase().endsWith('.json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        rawObjects = parsed;
      } else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.seasons)) {
          rawSeasons = parsed.seasons.filter(
            (s: unknown): s is Record<string, unknown> => Boolean(asPlainRecord(s))
          );
        }
        if (Array.isArray(parsed.tournaments)) {
          rawObjects = parsed.tournaments;
        } else if (rawSeasons.length > 0) {
          rawObjects = [];
        } else {
          return { rows: [], error: 'JSON không đúng định dạng lịch giải đấu (thiếu mảng tournaments).' };
        }
      } else {
        return { rows: [], error: 'JSON không đúng định dạng lịch giải đấu (thiếu mảng tournaments).' };
      }
    } catch {
      return { rows: [], error: 'Không đọc được nội dung JSON.' };
    }
  } else {
    const csv = parseCsv(trimmed);
    if (csv.rows.length === 0) {
      return { rows: [], error: 'File CSV không có dữ liệu.' };
    }
    rawObjects = csv.rows;
  }

  const seasonRegistry: SeasonMetaDraft[] = [];
  for (const sRec of rawSeasons) {
    mergeSeasonDraft(seasonRegistry, extractSeasonHintFromTopLevelItem(sRec));
  }

  const rowHints = rawObjects.map((rec) => extractSeasonHintFromRow(rec));
  for (const hint of rowHints) {
    mergeSeasonDraft(seasonRegistry, hint);
  }

  const rows: ParsedScheduleImportRow[] = rawObjects.map((rec, idx) => {
    const name = pickField(rec, ['ten_giai_dau', 'name', 'title', 'tournament', 'giai_dau']);
    const rawStart = pickField(rec, ['start_date', 'ngay_utc_7', 'ngay', 'date']);
    const rawTime = pickField(rec, ['gio_utc_7', 'gio', 'time']);
    const rawTier = pickField(rec, ['ngach', 'tier', 'category']);
    const rawFormat = pickField(rec, ['format', 'the_thuc']);
    const rawStatus = pickField(rec, ['trang_thai', 'status']);
    const rawRounds = pickField(rec, ['so_round', 'total_rounds', 'rounds']);
    const rawChallonge = pickField(rec, ['link_challonge', 'challonge_url', 'challonge', 'challonge_slug']);

    const rowHint = rowHints[idx];
    const mergedDraft = findSeasonDraft(seasonRegistry, rowHint);
    const resolvedSeasonName = (mergedDraft?.name || rowHint?.name || '').trim() || null;
    const hasRich = Boolean(mergedDraft?.hasRichMeta);
    const seasonSlug = hasRich ? mergedDraft?.slug || null : null;
    const seasonMeta: ExportedSeasonMeta | null =
      hasRich && mergedDraft && (mergedDraft.name || mergedDraft.slug)
        ? {
            name: mergedDraft.name,
            slug: mergedDraft.slug,
            start_date: mergedDraft.start_date,
            end_date: mergedDraft.end_date,
            status: mergedDraft.status || 'upcoming',
            description: mergedDraft.description,
          }
        : null;

    const parsedDate = parseFlexibleDateAndTime(rawStart, rawTime);
    const roundsNum = rawRounds ? Number(rawRounds) : 0;
    const slug = rawChallonge ? extractChallongeSlug(rawChallonge) || null : null;
    const challongeUrl = rawChallonge
      ? rawChallonge.startsWith('http')
        ? rawChallonge
        : slug
          ? `https://challonge.com/${slug}`
          : null
      : null;

    let error = '';
    if (name.length < 2) error = 'Tên giải đấu phải có >= 2 ký tự';
    else if (!parsedDate) error = 'Ngày diễn ra không hợp lệ (dùng YYYY-MM-DD hoặc DD/MM/YYYY)';

    return {
      rowIndex: idx + 1,
      name,
      dateKey: parsedDate?.dateKey || rawStart,
      timeStr: parsedDate?.timeStr || rawTime || '20:00',
      start_date: parsedDate?.iso || '',
      tier: normalizeImportedTierClient(rawTier),
      format: normalizeTournamentFormat(rawFormat),
      status: normalizeImportedStatusClient(rawStatus),
      total_rounds: Number.isFinite(roundsNum) ? Math.max(0, Math.floor(roundsNum)) : 0,
      challonge_url: challongeUrl,
      challonge_slug: slug,
      season: resolvedSeasonName,
      season_slug: seasonSlug,
      season_meta: seasonMeta,
      valid: !error,
      error: error || undefined,
    };
  });

  const exportedSeasons: ExportedSeasonMeta[] = seasonRegistry
    .filter((d) => d.hasRichMeta && (d.name || d.slug))
    .map((d) => ({
      name: d.name,
      slug: d.slug,
      start_date: d.start_date,
      end_date: d.end_date,
      status: d.status || 'upcoming',
      description: d.description,
    }));

  return exportedSeasons.length > 0 ? { rows, seasons: exportedSeasons } : { rows };
}

export interface ScheduleMonthOption {
  monthKey: string; // YYYY-MM
  label: string; // Tháng MM/YYYY
  count: number;
}

export function extractAvailableScheduleMonths(
  tournaments: Tournament[],
  fallbackMonthKey?: string
): ScheduleMonthOption[] {
  const counts = new Map<string, number>();
  if (fallbackMonthKey && /^\d{4}-\d{2}$/.test(fallbackMonthKey)) {
    counts.set(fallbackMonthKey, 0);
  }
  for (const t of tournaments) {
    const dk = toVnDateKey(t.start_date);
    if (!dk || dk.length < 7) continue;
    const mk = dk.slice(0, 7);
    counts.set(mk, (counts.get(mk) || 0) + 1);
  }

  return Array.from(counts.keys())
    .sort()
    .map((mk) => {
      const [y, m] = mk.split('-');
      return {
        monthKey: mk,
        label: `Tháng ${m}/${y}`,
        count: counts.get(mk) || 0,
      };
    });
}

export function filterTournamentsByMonths(
  tournaments: Tournament[],
  selectedMonthKeys: string[]
): Tournament[] {
  const selected = new Set(selectedMonthKeys);
  if (selected.size === 0) return [];
  return tournaments
    .filter((t) => {
      const dk = toVnDateKey(t.start_date);
      return dk.length >= 7 && selected.has(dk.slice(0, 7));
    })
    .sort((a, b) => {
      const ta = a.start_date ? Date.parse(a.start_date) : 0;
      const tb = b.start_date ? Date.parse(b.start_date) : 0;
      return ta - tb;
    });
}

export function filterTournamentsByDateRange(
  tournaments: Tournament[],
  dateFrom?: string | null,
  dateTo?: string | null
): Tournament[] {
  const rawFrom = String(dateFrom || '').trim();
  const rawTo = String(dateTo || '').trim();
  if (!rawFrom && !rawTo) return tournaments;

  const start = rawFrom && rawTo && rawFrom > rawTo ? rawTo : rawFrom;
  const end = rawFrom && rawTo && rawFrom > rawTo ? rawFrom : rawTo;

  return tournaments
    .filter((t) => {
      const dk = toVnDateKey(t.start_date);
      if (!dk) return false;
      if (start && dk < start) return false;
      if (end && dk > end) return false;
      return true;
    })
    .sort((a, b) => {
      const ta = a.start_date ? Date.parse(a.start_date) : 0;
      const tb = b.start_date ? Date.parse(b.start_date) : 0;
      return ta - tb;
    });
}

export function buildScheduleExportFilename(
  selectedMonthKeys: string[],
  ext: 'csv' | 'json' | 'ics',
  dateFrom?: string | null,
  dateTo?: string | null
): string {
  const rawFrom = String(dateFrom || '').trim();
  const rawTo = String(dateTo || '').trim();
  if (rawFrom && rawTo) {
    const start = rawFrom <= rawTo ? rawFrom : rawTo;
    const end = rawFrom <= rawTo ? rawTo : rawFrom;
    return `mahado-schedule-${start}_to_${end}.${ext}`;
  }
  const sorted = [...selectedMonthKeys].sort();
  if (sorted.length === 0) return `mahado-schedule.${ext}`;
  if (sorted.length === 1) return `mahado-schedule-${sorted[0]}.${ext}`;
  return `mahado-schedule-${sorted[0]}_to_${sorted[sorted.length - 1]}-${sorted.length}thang.${ext}`;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusViLabel(status?: string | null): string {
  if (status === 'ongoing' || status === 'active') return 'Đang diễn ra';
  if (status === 'completed' || status === 'ended') return 'Đã kết thúc';
  return 'Sắp diễn ra';
}

export function buildSchedulePrintHtml(
  tournaments: Tournament[],
  meta?: { seasonName?: string; monthsLabel?: string }
): string {
  const byMonth = new Map<string, Tournament[]>();
  for (const t of tournaments) {
    const dk = toVnDateKey(t.start_date);
    const mk = dk.length >= 7 ? dk.slice(0, 7) : '0000-00';
    const arr = byMonth.get(mk) || [];
    arr.push(t);
    byMonth.set(mk, arr);
  }

  const sectionsHtml = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mk, items]) => {
      const heading =
        mk === '0000-00'
          ? 'Chưa đặt ngày'
          : `Tháng ${mk.split('-')[1]} / ${mk.split('-')[0]}`;
      const rowsHtml = items
        .map((t) => {
          const dk = toVnDateKey(t.start_date);
          const dateLabel = dk ? dk.split('-').reverse().join('/') : '—';
          const timeLabel = toVnTimeString(t.start_date) || '—';
          const roundsLabel = Number(t.total_rounds || 0) > 0 ? `${t.total_rounds}` : 'Tùy số người';
          return `<tr>
            <td class="num">${escapeHtml(dateLabel)}</td>
            <td class="num">${escapeHtml(timeLabel)}</td>
            <td><strong>${escapeHtml(t.name)}</strong></td>
            <td>${escapeHtml(normalizeTier(t.tier).toUpperCase())}</td>
            <td>${escapeHtml(normalizeTournamentFormat(t.format).toUpperCase())}</td>
            <td>${escapeHtml(statusViLabel(t.status))}</td>
            <td class="num">${escapeHtml(roundsLabel)}</td>
          </tr>`;
        })
        .join('');

      return `<section class="month-block">
        <h2>${escapeHtml(heading)} <span>(${items.length} giải)</span></h2>
        <table>
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Giờ</th>
              <th>Tên giải đấu</th>
              <th>Ngạch</th>
              <th>Format</th>
              <th>Trạng thái</th>
              <th>Rounds</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Mahado Score - Lịch giải đấu</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Be Vietnam Pro', system-ui, -apple-system, sans-serif; color: #111827; margin: 0; font-size: 12px; }
    header { border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 0.04em; }
    .meta { font-size: 11px; color: #4b5563; margin-top: 4px; }
    .month-block { margin-bottom: 18px; break-inside: avoid; }
    h2 { font-size: 14px; text-transform: uppercase; color: #0369a1; margin: 0 0 8px; }
    h2 span { font-weight: 500; color: #6b7280; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; font-size: 10px; text-transform: uppercase; color: #374151; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Mahado Score — Lịch Giải Đấu</h1>
      <div class="meta">${escapeHtml(meta?.seasonName || 'Tất cả mùa giải')}${meta?.monthsLabel ? ` · ${escapeHtml(meta.monthsLabel)}` : ''}</div>
    </div>
    <div class="meta">Tổng: ${tournaments.length} giải đấu</div>
  </header>
  ${sectionsHtml}
</body>
</html>`;
}

export function buildLeaderboardPrintHtml(
  data: LeaderboardResponse,
  formatColumns: Array<{ slug: string; name: string }> = []
): string {
  const dynamicCols =
    formatColumns.length > 0
      ? formatColumns
      : [
          { slug: 'edison', name: 'EDISON' },
          { slug: 'hat', name: 'HAT' },
        ];

  const rowsHtml = (data.leaderboard || [])
    .map(
      (e) => `<tr>
        <td class="num center"><strong>#${e.rank}</strong></td>
        <td><strong>${escapeHtml(e.player.name)}</strong>${e.player.nickname && e.player.nickname !== e.player.name ? ` <span class="muted">/ ${escapeHtml(e.player.nickname)}</span>` : ''}</td>
        <td class="num center">${e.tournaments_played}</td>
        <td class="num center">${e.wins}–${e.draws}–${e.losses}</td>
        <td class="num right">${e.win_rate.toFixed(1)}%</td>
        ${dynamicCols.map((f) => `<td class="num right">${(e.byFormat?.[f.slug]?.points ?? 0).toFixed(1)}</td>`).join('')}
        <td class="num right"><strong>${e.total_points.toFixed(1)}</strong></td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Mahado Score - Bảng xếp hạng</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Be Vietnam Pro', system-ui, -apple-system, sans-serif; color: #111827; margin: 0; font-size: 12px; }
    header { border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 0.04em; }
    .meta { font-size: 11px; color: #4b5563; margin-top: 4px; }
    .muted { color: #6b7280; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; font-size: 10px; text-transform: uppercase; color: #374151; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .center { text-align: center; }
    .right { text-align: right; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>Mahado Score — Bảng Xếp Hạng</h1>
      <div class="meta">${escapeHtml(data.season?.name || 'Mùa giải')} · Format: ${escapeHtml((data.format || 'all').toUpperCase())}</div>
    </div>
    <div class="meta">${data.leaderboard.length} người chơi · ${data.stats?.total_tournaments ?? 0} giải đấu</div>
  </header>
  <table>
    <thead>
      <tr>
        <th class="center">#</th>
        <th>Người chơi</th>
        <th class="center">Giải</th>
        <th class="center">T–H–B</th>
        <th class="right">Tỉ lệ</th>
        ${dynamicCols.map((f) => `<th class="right">${escapeHtml(f.name)}</th>`).join('')}
        <th class="right">Tổng điểm</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;
}

export function printHtmlAsPdf(html: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  }, 120);
}

// ===== LEADERBOARD EXPORT & IMPORT =====

export function exportLeaderboardToCsv(
  data: LeaderboardResponse,
  formatColumns: Array<{ slug: string; name: string }> = []
): string {
  const dynamicCols =
    formatColumns.length > 0
      ? formatColumns
      : [
          { slug: 'edison', name: 'EDISON' },
          { slug: 'hat', name: 'HAT' },
        ];

  const headers = [
    'Hạng',
    'Người chơi',
    'Nickname',
    'Challonge',
    'Số giải',
    'Thắng',
    'Hòa',
    'Thua',
    'Tỉ lệ thắng (%)',
    'Điểm cơ bản',
    'Bonus',
    'Tổng điểm',
    ...dynamicCols.map((f) => `${f.name} (điểm)`),
    'Chi tiết giải',
  ];

  const rows = (data.leaderboard || []).map((entry) => [
    entry.rank,
    entry.player.name,
    entry.player.nickname || '',
    entry.player.challonge_username || '',
    entry.tournaments_played,
    entry.wins,
    entry.draws,
    entry.losses,
    entry.win_rate.toFixed(2),
    entry.base_points,
    entry.bonus_points,
    entry.total_points,
    ...dynamicCols.map((f) => entry.byFormat?.[f.slug]?.points ?? 0),
    entry.tournaments
      .map((t) => `${t.tournament_name}: ${t.points}`)
      .join(' | '),
  ]);

  return buildCsv(headers, rows);
}

export function exportLeaderboardToJson(data: LeaderboardResponse): string {
  const payload = {
    type: 'mahado_leaderboard',
    version: 1,
    exportedAt: new Date().toISOString(),
    format: data.format || 'all',
    season: data.season
      ? {
          id: data.season.id,
          documentId: data.season.documentId,
          name: data.season.name,
          slug: data.season.slug,
          status: data.season.status,
        }
      : null,
    stats: data.stats,
    leaderboard: data.leaderboard,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildLeaderboardTemplateCsv(): string {
  return buildCsv(
    ['Người chơi', 'Nickname', 'Challonge', 'Thắng', 'Hòa', 'Thua', 'Tổng điểm'],
    [
      ['Nguyễn Văn A', 'Ace', 'van_a', 4, 0, 1, 4.0],
      ['Trần Thị B', '', 'thi_b', 3, 1, 1, 3.5],
    ]
  );
}

export function parseLeaderboardImportContent(
  content: string,
  filename = ''
): { rows: ParsedLeaderboardImportRow[]; error?: string } {
  const trimmed = String(content || '').replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { rows: [], error: 'File import đang trống.' };
  }

  let rawObjects: Record<string, unknown>[] = [];
  const looksLikeJson =
    filename.toLowerCase().endsWith('.json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (looksLikeJson) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        rawObjects = parsed;
      } else if (parsed && Array.isArray(parsed.leaderboard)) {
        rawObjects = parsed.leaderboard;
      } else if (parsed && Array.isArray(parsed.entries)) {
        rawObjects = parsed.entries;
      } else {
        return { rows: [], error: 'JSON không đúng định dạng bảng xếp hạng (thiếu mảng leaderboard).' };
      }
    } catch {
      return { rows: [], error: 'Không đọc được nội dung JSON.' };
    }
  } else {
    const csv = parseCsv(trimmed);
    if (csv.rows.length === 0) {
      return { rows: [], error: 'File CSV không có dữ liệu.' };
    }
    rawObjects = csv.rows;
  }

  const parseNum = (raw: string, fallback = 0) => {
    if (!raw) return fallback;
    const normalized = raw.replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : NaN;
  };

  const rows: ParsedLeaderboardImportRow[] = rawObjects.map((rec, idx) => {
    const nestedPlayer =
      rec.player && typeof rec.player === 'object'
        ? (rec.player as Record<string, unknown>)
        : null;

    const name =
      (nestedPlayer?.name ? String(nestedPlayer.name).trim() : '') ||
      pickField(rec, ['nguoi_choi', 'player', 'name', 'ten_nguoi_choi']);
    const nickname =
      (nestedPlayer?.nickname ? String(nestedPlayer.nickname).trim() : '') ||
      pickField(rec, ['nickname', 'biet_danh']);
    const challonge =
      (nestedPlayer?.challonge_username ? String(nestedPlayer.challonge_username).trim() : '') ||
      pickField(rec, ['challonge', 'challonge_username']);

    const wins = parseNum(pickField(rec, ['thang', 'wins', 'win', 'w']), 0);
    const draws = parseNum(pickField(rec, ['hoa', 'draws', 'draw', 'd']), 0);
    const losses = parseNum(pickField(rec, ['thua', 'losses', 'loss', 'l']), 0);
    const byes = parseNum(pickField(rec, ['bye', 'byes']), 0);
    const rawTotal = pickField(rec, ['tong_diem', 'total_points', 'points', 'diem']);
    const computedFallback =
      (Number.isFinite(wins) ? wins : 0) +
      (Number.isFinite(draws) ? draws * 0.5 : 0) +
      (Number.isFinite(byes) ? byes : 0);
    const totalPoints = rawTotal ? parseNum(rawTotal, computedFallback) : computedFallback;

    let error = '';
    if (!name) error = 'Thiếu tên người chơi';
    else if (
      !Number.isFinite(wins) ||
      !Number.isFinite(draws) ||
      !Number.isFinite(losses) ||
      !Number.isFinite(totalPoints)
    ) {
      error = 'Số trận hoặc điểm không phải số hợp lệ';
    }

    return {
      rowIndex: idx + 1,
      name,
      nickname: nickname || null,
      challonge_username: challonge || null,
      wins: Number.isFinite(wins) ? Math.max(0, Math.floor(wins)) : 0,
      draws: Number.isFinite(draws) ? Math.max(0, Math.floor(draws)) : 0,
      losses: Number.isFinite(losses) ? Math.max(0, Math.floor(losses)) : 0,
      byes: Number.isFinite(byes) ? Math.max(0, Math.floor(byes)) : 0,
      total_points: Number.isFinite(totalPoints) ? totalPoints : 0,
      valid: !error,
      error: error || undefined,
    };
  });

  return { rows };
}
