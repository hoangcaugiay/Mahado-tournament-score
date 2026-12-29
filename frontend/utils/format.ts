import type {
  FormatColorPreset,
  MatchResult,
  ScoringRule,
  Tournament,
  TournamentFormat,
  TournamentFormatFilter,
  TournamentTier,
} from '~/types';

export const DEFAULT_SCORING_RULE: ScoringRule = {
  win: 1,
  draw: 0.5,
  loss: 0,
  bye: 1,
  top4_bonus: 0,
  top8_bonus: 0,
};

export interface TierMeta {
  value: TournamentTier;
  label: string;
  shortLabel: string;
  description: string;
}

export const TOURNAMENT_TIERS: TierMeta[] = [
  {
    value: 'weekly',
    label: 'Weekly / Local',
    shortLabel: 'Weekly',
    description: 'Giải đấu cộng đồng hàng tuần',
  },
  {
    value: 'monthly',
    label: 'Monthly Cup',
    shortLabel: 'Monthly',
    description: 'Giải đấu định kỳ hàng tháng có bonus cao',
  },
  {
    value: 'major',
    label: 'Major / Championship',
    shortLabel: 'Major',
    description: 'Giải đấu lớn và vòng loại vô địch mùa',
  },
  {
    value: 'fun',
    label: 'Fun / Special',
    shortLabel: 'Special',
    description: 'Giải giao lưu, format đặc biệt',
  },
];

export type SidebarTierKey = 'weekly' | 'monthly' | 'special';

export interface SidebarTierGroupMeta {
  key: SidebarTierKey;
  label: string;
  shortLabel: string;
  description: string;
  tiers: TournamentTier[];
}

export const SIDEBAR_TIER_GROUPS: SidebarTierGroupMeta[] = [
  {
    key: 'weekly',
    label: 'Weekly / Local',
    shortLabel: 'Weekly / Local',
    description: 'Giải đấu cộng đồng hàng tuần',
    tiers: ['weekly'],
  },
  {
    key: 'monthly',
    label: 'Monthly Cup',
    shortLabel: 'Monthly Cup',
    description: 'Giải đấu định kỳ hàng tháng có bonus cao',
    tiers: ['monthly'],
  },
  {
    key: 'special',
    label: 'Championship / Special',
    shortLabel: 'Championship',
    description: 'Giải vô địch mùa và sự kiện đặc biệt',
    tiers: ['major', 'fun'],
  },
];

export function tierToGroupKey(tier?: string | null): SidebarTierKey {
  if (tier === 'special') return 'special';
  const normalized = normalizeTier(tier);
  if (normalized === 'monthly') return 'monthly';
  if (normalized === 'major' || normalized === 'fun') return 'special';
  return 'weekly';
}

export function matchesTierFilter(
  tournamentTier: string | null | undefined,
  filter: string | undefined
): boolean {
  if (!filter) return true;
  if (filter === 'special') {
    const t = normalizeTier(tournamentTier);
    return t === 'major' || t === 'fun';
  }
  return normalizeTier(tournamentTier) === filter;
}

export function normalizeTier(tier?: string | null): TournamentTier {
  if (tier === 'weekly' || tier === 'monthly' || tier === 'major' || tier === 'fun') {
    return tier;
  }
  return 'weekly';
}

export function tierLabel(tier?: string | null): string {
  if (tier === 'special') return 'Championship / Special';
  const normalized = normalizeTier(tier);
  return TOURNAMENT_TIERS.find((t) => t.value === normalized)?.label || 'Weekly / Local';
}

export function tierShortLabel(tier?: string | null): string {
  const normalized = normalizeTier(tier);
  return TOURNAMENT_TIERS.find((t) => t.value === normalized)?.shortLabel || 'Weekly';
}

export interface FormatMeta {
  value: TournamentFormat;
  label: string;
  shortLabel: string;
  description: string;
}

export const TOURNAMENT_FORMATS: FormatMeta[] = [
  {
    value: 'edison',
    label: 'EDISON',
    shortLabel: 'EDISON',
    description: 'Format Edison (April 2010)',
  },
  {
    value: 'hat',
    label: 'HAT',
    shortLabel: 'HAT',
    description: 'Format HAT (2014)',
  },
];

export const FORMAT_FILTER_TABS: Array<{
  value: TournamentFormatFilter;
  label: string;
  compactLabel: string;
}> = [
  { value: 'all', label: 'TỔNG (2 FORMAT)', compactLabel: 'Tất cả' },
  { value: 'edison', label: 'EDISON', compactLabel: 'EDISON' },
  { value: 'hat', label: 'HAT', compactLabel: 'HAT' },
];

export const FORMAT_COLOR_PRESETS: Array<{
  value: FormatColorPreset;
  label: string;
  dotClass: string;
  badgeClass: string;
  activeTabClass: string;
  cardBorderClass: string;
  titleClass: string;
}> = [
  {
    value: 'cyan',
    label: 'Xanh Cyan',
    dotClass: 'bg-accent',
    badgeClass: 'border-accent/40 bg-accent/15 text-accent',
    activeTabClass:
      'border-accent/70 bg-accent/20 text-accent shadow-sm ring-1 ring-accent/35 opacity-100',
    cardBorderClass: 'border-accent/30',
    titleClass: 'text-accent',
  },
  {
    value: 'purple',
    label: 'Tím',
    dotClass: 'bg-purple-500 dark:bg-purple-400',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-600 dark:text-purple-300',
    activeTabClass:
      'border-purple-500/70 bg-purple-500/20 text-purple-600 dark:text-purple-300 shadow-sm ring-1 ring-purple-500/35 opacity-100',
    cardBorderClass: 'border-purple-500/30',
    titleClass: 'text-purple-600 dark:text-purple-300',
  },
  {
    value: 'amber',
    label: 'Vàng Gold',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-600 dark:text-amber-300',
    activeTabClass:
      'border-amber-500/70 bg-amber-500/20 text-amber-600 dark:text-amber-300 shadow-sm ring-1 ring-amber-500/35 opacity-100',
    cardBorderClass: 'border-amber-500/30',
    titleClass: 'text-amber-600 dark:text-amber-300',
  },
  {
    value: 'emerald',
    label: 'Xanh Lá',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    activeTabClass:
      'border-emerald-500/70 bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 shadow-sm ring-1 ring-emerald-500/35 opacity-100',
    cardBorderClass: 'border-emerald-500/30',
    titleClass: 'text-emerald-600 dark:text-emerald-300',
  },
  {
    value: 'rose',
    label: 'Đỏ Hồng',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-300',
    activeTabClass:
      'border-rose-500/70 bg-rose-500/20 text-rose-600 dark:text-rose-300 shadow-sm ring-1 ring-rose-500/35 opacity-100',
    cardBorderClass: 'border-rose-500/30',
    titleClass: 'text-rose-600 dark:text-rose-300',
  },
];

export function getFormatColorPalette(color?: string | null) {
  return (
    FORMAT_COLOR_PRESETS.find((p) => p.value === color) || FORMAT_COLOR_PRESETS[0]
  );
}

export function normalizeTournamentFormat(format?: string | null): TournamentFormat {
  const normalized = String(format || '').trim().toLowerCase();
  return normalized || 'edison';
}

export function normalizeFormatFilter(format?: string | null): TournamentFormatFilter {
  const normalized = String(format || '').trim().toLowerCase();
  if (!normalized || normalized === 'all') return 'all';
  return normalized;
}

export function formatLabel(format?: string | null): string {
  const normalized = normalizeTournamentFormat(format);
  if (normalized === 'hat') return 'HAT';
  if (normalized === 'edison') return 'EDISON';
  return normalized.toUpperCase();
}

export function formatShortLetter(format?: string | null): string {
  const normalized = normalizeTournamentFormat(format);
  if (normalized === 'hat') return 'H';
  if (normalized === 'edison') return 'E';
  return normalized.slice(0, 3).toUpperCase();
}

export function formatIconSrc(format?: string | null): string {
  const normalized = normalizeTournamentFormat(format);
  if (normalized === 'hat') return '/images/formats/hat-morall.webp';
  if (normalized === 'edison') return '/images/formats/edison-dandy.webp';
  return '';
}

export function matchesFormatFilter(
  tournamentFormat: string | null | undefined,
  filter: TournamentFormatFilter | string | undefined
): boolean {
  if (!filter || filter === 'all') return true;
  return normalizeTournamentFormat(tournamentFormat) === normalizeTournamentFormat(filter);
}

export function computeTournamentSummary(tournament: Tournament): {
  playersCount: number;
  maxRoundRecorded: number;
  totalPointsAwarded: number;
  winnerName: string | null;
  winnerId: string | null;
} {
  const scores = tournament.round_scores || [];
  if (scores.length === 0) {
    return {
      playersCount: 0,
      maxRoundRecorded: 0,
      totalPointsAwarded: 0,
      winnerName: null,
      winnerId: null,
    };
  }

  const byPlayer = new Map<
    string,
    { id: string; name: string; points: number; wins: number }
  >();
  let maxRoundRecorded = 0;
  let totalPointsAwarded = 0;

  for (const s of scores) {
    if ((s.round_number || 0) > maxRoundRecorded) {
      maxRoundRecorded = s.round_number || 0;
    }
    totalPointsAwarded += Number(s.points || 0);
    const pid = s.player?.documentId;
    if (!pid || !s.player?.name) continue;
    if (!byPlayer.has(pid)) {
      byPlayer.set(pid, { id: pid, name: s.player.name, points: 0, wins: 0 });
    }
    const entry = byPlayer.get(pid)!;
    entry.points += Number(s.points || 0);
    if (s.result === 'win') entry.wins += 1;
  }

  const ranked = Array.from(byPlayer.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.name.localeCompare(b.name);
  });

  const winner = tournament.status === 'completed' ? ranked[0] || null : null;

  return {
    playersCount: byPlayer.size,
    maxRoundRecorded,
    totalPointsAwarded: Math.round(totalPointsAwarded * 100) / 100,
    winnerName: winner?.name || null,
    winnerId: winner?.id || null,
  };
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function toDateTimeLocal(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function fromDateTimeLocal(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function formatPoints(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '0';
  const num = Number(value);
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/\.?0+$/, '');
}

export function formatScoreFixed(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '0.0';
  const num = Number(value);
  const rounded = Math.round(num * 100) / 100;
  if (Number.isInteger(rounded) || Math.round(rounded * 10) === rounded * 10) {
    return rounded.toFixed(1);
  }
  return rounded.toFixed(2).replace(/0+$/, '');
}

export function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function extractChallongeSlug(urlOrSlug?: string | null): string {
  if (!urlOrSlug) return '';
  const trimmed = urlOrSlug.trim();
  if (!trimmed.includes('://') && !trimmed.includes('challonge.com')) {
    return trimmed.replace(/^\/+|\/+$/g, '');
  }
  try {
    const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (!parts.length) return '';
    const slug = parts[parts.length - 1];
    const hostParts = parsed.hostname.split('.');
    if (hostParts.length > 2 && hostParts[0] !== 'www' && hostParts[0] !== 'api') {
      return `${hostParts[0]}-${slug}`;
    }
    return slug;
  } catch {
    return '';
  }
}

export function resultLabel(result: MatchResult): string {
  switch (result) {
    case 'win':
      return 'W';
    case 'draw':
      return 'D';
    case 'bye':
      return 'BYE';
    default:
      return 'L';
  }
}

export function defaultPointsForResult(
  result: MatchResult,
  rule?: Partial<ScoringRule> | null
): number {
  const merged: ScoringRule = {
    ...DEFAULT_SCORING_RULE,
    ...(rule || {}),
  };
  return Number(merged[result] ?? 0);
}

export function getDistinctNickname(
  name?: string | null,
  nickname?: string | null
): string | null {
  const trimmedNick = (nickname ?? '').trim();
  if (!trimmedNick) return null;
  const trimmedName = (name ?? '').trim();
  if (trimmedNick.toLowerCase() === trimmedName.toLowerCase()) return null;
  return trimmedNick;
}
