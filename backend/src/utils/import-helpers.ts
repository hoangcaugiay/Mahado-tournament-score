import { extractChallongeSlug } from './challonge';
import {
  normalizeScoringRule,
  normalizeTournamentFormat,
  roundNumber,
} from './scoring';

export interface ScheduleImportItem {
  name: string;
  start_date: string;
  tier?: string | null;
  format?: string | null;
  status?: string | null;
  total_rounds?: number | null;
  challonge_url?: string | null;
  challonge_slug?: string | null;
  season?: string | null;
  scoring_rule?: unknown;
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

  const rawDate = String(item?.start_date || '').trim();
  const parsedMs = rawDate ? Date.parse(rawDate) : NaN;
  if (!Number.isFinite(parsedMs)) {
    return { valid: false, error: `Ngày giờ không hợp lệ cho giải "${name}".` };
  }

  const rawUrl = item.challonge_url ? String(item.challonge_url).trim() : '';
  const extractedSlug = extractChallongeSlug(rawUrl || item.challonge_slug || '') || null;
  const challongeUrl = rawUrl || (extractedSlug ? `https://challonge.com/${extractedSlug}` : null);
  const rawRounds = Number(item.total_rounds ?? 0);

  return {
    valid: true,
    data: {
      name,
      start_date: new Date(parsedMs).toISOString(),
      tier: normalizeImportTier(item.tier),
      format: normalizeTournamentFormat(item.format),
      status: normalizeImportStatus(item.status),
      total_rounds: Number.isFinite(rawRounds) ? Math.max(0, Math.floor(rawRounds)) : 0,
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
