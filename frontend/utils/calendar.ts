import type { Season, Tournament, TournamentTier } from '../types';

export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface VnDateParts {
  dateKey: string;
  time: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export type CalendarTierFilter = 'all' | 'weekly' | 'monthly' | 'special';

export interface CalendarInitialView {
  year: number;
  month: number;
  selectedDateKey: string;
  todayKey: string;
  jumpedToSeasonStart: boolean;
}

export interface MonthCalendarStats {
  monthTotal: number;
  upcomingCount: number;
  nearestUpcoming: { name: string; dateKey: string; time: string } | null;
  ongoingCount: number;
  firstOngoingName: string | null;
  monthPlayersCount: number;
  tournamentsWithPlayersCount: number;
  seasonPlayersCount: number;
}

const VN_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  if (!dateKey || typeof dateKey !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() !== month - 1 ||
    utcCheck.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function normalizeTierValue(tier?: string | null): TournamentTier {
  if (tier === 'weekly' || tier === 'monthly' || tier === 'major' || tier === 'fun') {
    return tier;
  }
  return 'weekly';
}

export function parseIsoToVnParts(iso?: string | null): VnDateParts | null {
  if (!iso || typeof iso !== 'string') return null;
  const trimmed = iso.trim();
  if (!trimmed) return null;

  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;

  const shifted = new Date(ms + VN_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();

  return {
    dateKey: formatDateKey(year, month, day),
    time: `${pad2(hour)}:${pad2(minute)}`,
    year,
    month,
    day,
    hour,
    minute,
  };
}

export function toVnDateKey(iso?: string | null): string {
  return parseIsoToVnParts(iso)?.dateKey ?? '';
}

export function toVnTimeString(iso?: string | null): string {
  return parseIsoToVnParts(iso)?.time ?? '';
}

export function isSameVnDate(
  currentStartDate: string | null | undefined,
  targetDateKey: string
): boolean {
  const parsedTarget = parseDateKey(targetDateKey);
  if (!parsedTarget) return false;

  const currentDateKey = toVnDateKey(currentStartDate);
  if (!currentDateKey) return false;

  return (
    currentDateKey ===
    formatDateKey(parsedTarget.year, parsedTarget.month, parsedTarget.day)
  );
}

export function computeMovedTournamentStartDate(
  currentStartDate: string | null | undefined,
  targetDateKey: string,
  fallbackTime = '20:00'
): string | null {
  const parsedTarget = parseDateKey(targetDateKey);
  if (!parsedTarget) return null;

  const normalizedTargetKey = formatDateKey(
    parsedTarget.year,
    parsedTarget.month,
    parsedTarget.day
  );
  const currentParts = parseIsoToVnParts(currentStartDate);
  const timeStr = currentParts?.time ?? fallbackTime;
  return fromVnDateAndTime(normalizedTargetKey, timeStr);
}

export function fromVnDateAndTime(dateKey: string, timeStr: string): string | null {
  const parsedDate = parseDateKey(dateKey);
  if (!parsedDate) return null;

  if (!timeStr || typeof timeStr !== 'string') return null;
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!timeMatch) return null;

  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const utcMs = Date.UTC(
    parsedDate.year,
    parsedDate.month - 1,
    parsedDate.day,
    hour,
    minute,
    0,
    0
  );
  return new Date(utcMs - VN_OFFSET_MS).toISOString();
}

export function getVnTodayDateKey(now?: Date): string {
  const base = now ?? new Date();
  const ms = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
  const shifted = new Date(ms + VN_OFFSET_MS);
  return formatDateKey(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

export function getVnCurrentYearMonth(now?: Date): { year: number; month: number } {
  const base = now ?? new Date();
  const ms = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
  const shifted = new Date(ms + VN_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
  };
}

export function isTodayInSeasonRange(
  season: Pick<Season, 'start_date' | 'end_date'> | null | undefined,
  todayKey: string
): boolean {
  const startParts = parseIsoToVnParts(season?.start_date);
  if (!startParts || !parseDateKey(todayKey)) return false;

  const normalizedTodayKey = todayKey.trim();
  const endParts = parseIsoToVnParts(season?.end_date);
  if (endParts) {
    return normalizedTodayKey >= startParts.dateKey && normalizedTodayKey <= endParts.dateKey;
  }
  return normalizedTodayKey >= startParts.dateKey;
}

export function resolveSeasonCalendarView(
  season: Pick<Season, 'start_date' | 'end_date'> | null | undefined,
  now?: Date
): CalendarInitialView {
  const targetNow = now ?? new Date();
  const todayKey = getVnTodayDateKey(targetNow);
  const currentYm = getVnCurrentYearMonth(targetNow);
  const startParts = parseIsoToVnParts(season?.start_date);

  if (startParts && !isTodayInSeasonRange(season, todayKey)) {
    return {
      year: startParts.year,
      month: startParts.month,
      selectedDateKey: startParts.dateKey,
      todayKey,
      jumpedToSeasonStart: true,
    };
  }

  return {
    year: currentYm.year,
    month: currentYm.month,
    selectedDateKey: todayKey,
    todayKey,
    jumpedToSeasonStart: false,
  };
}

export function formatVnFullDate(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey || '';

  const utcDate = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  const weekday = VN_WEEKDAYS[utcDate.getUTCDay()];
  return `${weekday}, ${pad2(parsed.day)}/${pad2(parsed.month)}/${String(parsed.year).padStart(4, '0')}`;
}

export function formatVnDayMonth(dateKey: string): string {
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey || '';
  return `${pad2(parsed.day)}/${pad2(parsed.month)}`;
}

export function buildCalendarGridDays(
  year: number,
  month: number,
  todayKey: string
): CalendarDayCell[] {
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadingDaysCount = (firstDayWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const totalCells = Math.ceil((leadingDaysCount + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(Date.UTC(year, month - 1, 1 - leadingDaysCount + i));
    const cellYear = d.getUTCFullYear();
    const cellMonth = d.getUTCMonth() + 1;
    const dayNumber = d.getUTCDate();
    const dateKey = formatDateKey(cellYear, cellMonth, dayNumber);

    cells.push({
      dateKey,
      dayNumber,
      isCurrentMonth: cellYear === year && cellMonth === month,
      isToday: dateKey === todayKey,
    });
  }
  return cells;
}

export function matchesCalendarTierFilter(
  tier: string | null | undefined,
  filter: CalendarTierFilter
): boolean {
  if (filter === 'all') return true;
  const normalized = normalizeTierValue(tier);
  if (filter === 'special') {
    return normalized === 'major' || normalized === 'fun';
  }
  return normalized === filter;
}

export function computeMonthCalendarStats(
  tournaments: Tournament[],
  year: number,
  month: number,
  now?: Date,
  seasonTotalPlayersFallback?: number
): MonthCalendarStats {
  const nowDate = now ?? new Date();
  const nowMs = Number.isNaN(nowDate.getTime()) ? Date.now() : nowDate.getTime();

  let monthTotal = 0;
  let upcomingCount = 0;
  let ongoingCount = 0;
  let firstOngoingName: string | null = null;
  let tournamentsWithPlayersCount = 0;

  const monthPlayerIds = new Set<string>();
  const seasonPlayerIds = new Set<string>();
  const upcomingCandidates: Array<{
    name: string;
    dateKey: string;
    time: string;
    ms: number;
  }> = [];

  for (const t of tournaments) {
    const parts = parseIsoToVnParts(t.start_date);
    const inViewedMonth = Boolean(parts && parts.year === year && parts.month === month);

    const tourneyPlayerIds = new Set<string>();
    for (const score of t.round_scores || []) {
      const pid = score.player?.documentId;
      if (!pid) continue;
      seasonPlayerIds.add(pid);
      if (inViewedMonth) {
        monthPlayerIds.add(pid);
        tourneyPlayerIds.add(pid);
      }
    }

    if (!inViewedMonth || !parts) continue;

    monthTotal += 1;
    if (tourneyPlayerIds.size > 0) {
      tournamentsWithPlayersCount += 1;
    }

    if (t.status === 'upcoming') {
      upcomingCount += 1;
      upcomingCandidates.push({
        name: t.name,
        dateKey: parts.dateKey,
        time: parts.time,
        ms: t.start_date ? Date.parse(t.start_date) : Number.POSITIVE_INFINITY,
      });
    } else if (t.status === 'ongoing') {
      ongoingCount += 1;
      if (firstOngoingName === null) {
        firstOngoingName = t.name;
      }
    }
  }

  upcomingCandidates.sort((a, b) => a.ms - b.ms);
  const futureUpcoming = upcomingCandidates.filter(
    (item) => !Number.isNaN(item.ms) && item.ms >= nowMs
  );
  const chosenUpcoming = futureUpcoming[0] ?? upcomingCandidates[0] ?? null;

  const seasonPlayersCount =
    typeof seasonTotalPlayersFallback === 'number' &&
    Number.isFinite(seasonTotalPlayersFallback) &&
    seasonTotalPlayersFallback > 0
      ? seasonTotalPlayersFallback
      : seasonPlayerIds.size;

  return {
    monthTotal,
    upcomingCount,
    nearestUpcoming: chosenUpcoming
      ? {
          name: chosenUpcoming.name,
          dateKey: chosenUpcoming.dateKey,
          time: chosenUpcoming.time,
        }
      : null,
    ongoingCount,
    firstOngoingName,
    monthPlayersCount: monthPlayerIds.size,
    tournamentsWithPlayersCount,
    seasonPlayersCount,
  };
}
