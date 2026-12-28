import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VN_OFFSET_MS,
  parseIsoToVnParts,
  toVnDateKey,
  toVnTimeString,
  fromVnDateAndTime,
  getVnTodayDateKey,
  getVnCurrentYearMonth,
  formatVnFullDate,
  formatVnDayMonth,
  buildCalendarGridDays,
  matchesCalendarTierFilter,
  computeMonthCalendarStats,
  type CalendarTierFilter,
} from '../utils/calendar.ts';
import type { Player, RoundScore, Tournament, TournamentStatus, TournamentTier } from '../types/index.ts';

function makePlayer(documentId: string, name = `Player ${documentId}`): Player {
  return {
    id: 1,
    documentId,
    name,
  };
}

function makeRoundScore(id: number, player?: Player | null): RoundScore {
  return {
    id,
    documentId: `rs-${id}`,
    round_number: 1,
    points: 3,
    result: 'win',
    player: player ?? null,
  };
}

function makeTournament(overrides: Partial<Tournament> & { documentId: string; name: string }): Tournament {
  return {
    id: 1,
    slug: overrides.documentId,
    status: 'upcoming' as TournamentStatus,
    tier: 'weekly' as TournamentTier,
    total_rounds: 4,
    start_date: '2026-12-15T13:00:00.000Z',
    ...overrides,
  };
}

describe('SPEC §3: UTC+7 timezone parsing & serialization', () => {
  it('defines VN_OFFSET_MS as fixed +7 hours', () => {
    assert.equal(VN_OFFSET_MS, 7 * 60 * 60 * 1000);
  });

  const boundaryCases = [
    {
      label: '00:00 VN boundary rolls to next calendar day',
      iso: '2026-12-28T17:00:00.000Z',
      dateKey: '2026-12-29',
      time: '00:00',
      year: 2026,
      month: 12,
      day: 29,
      hour: 0,
      minute: 0,
    },
    {
      label: '23:59 VN boundary stays on same calendar day',
      iso: '2026-12-28T16:59:00.000Z',
      dateKey: '2026-12-28',
      time: '23:59',
      year: 2026,
      month: 12,
      day: 28,
      hour: 23,
      minute: 59,
    },
    {
      label: 'New Year rollover in UTC+7',
      iso: '2026-12-31T17:00:00.000Z',
      dateKey: '2027-01-01',
      time: '00:00',
      year: 2027,
      month: 1,
      day: 1,
      hour: 0,
      minute: 0,
    },
    {
      label: 'explicit +07:00 ISO string preserves VN wall-clock date/time',
      iso: '2026-12-29T20:30:00+07:00',
      dateKey: '2026-12-29',
      time: '20:30',
      year: 2026,
      month: 12,
      day: 29,
      hour: 20,
      minute: 30,
    },
  ];

  for (const tc of boundaryCases) {
    it(`parseIsoToVnParts / toVnDateKey / toVnTimeString: ${tc.label}`, () => {
      assert.deepEqual(parseIsoToVnParts(tc.iso), {
        dateKey: tc.dateKey,
        time: tc.time,
        year: tc.year,
        month: tc.month,
        day: tc.day,
        hour: tc.hour,
        minute: tc.minute,
      });
      assert.equal(toVnDateKey(tc.iso), tc.dateKey);
      assert.equal(toVnTimeString(tc.iso), tc.time);
    });
  }

  it('fromVnDateAndTime round-trips VN date+time across 00:00, 23:59, and New Year boundaries', () => {
    const pairs: Array<[string, string, string]> = [
      ['2026-12-29', '00:00', '2026-12-28T17:00:00.000Z'],
      ['2026-12-28', '23:59', '2026-12-28T16:59:00.000Z'],
      ['2027-01-01', '00:00', '2026-12-31T17:00:00.000Z'],
      ['2024-02-29', '19:30', '2024-02-29T12:30:00.000Z'],
    ];

    for (const [dateKey, timeStr, expectedIso] of pairs) {
      const iso = fromVnDateAndTime(dateKey, timeStr);
      assert.equal(iso, expectedIso);
      assert.equal(toVnDateKey(iso), dateKey);
      assert.equal(toVnTimeString(iso), timeStr);
    }
  });

  it('returns null / empty strings for invalid ISO strings', () => {
    for (const invalid of [null, undefined, '', '   ', 'not-a-date']) {
      assert.equal(parseIsoToVnParts(invalid), null);
      assert.equal(toVnDateKey(invalid), '');
      assert.equal(toVnTimeString(invalid), '');
    }
  });

  it('fromVnDateAndTime returns null for invalid calendar dates and times', () => {
    const invalidInputs: Array<[string, string]> = [
      ['2026-02-30', '19:00'],
      ['2026-02-29', '19:00'],
      ['2026-04-31', '19:00'],
      ['2026-13-01', '19:00'],
      ['2026-00-10', '19:00'],
      ['2026/12/29', '19:00'],
      ['2026-12-29', '25:00'],
      ['2026-12-29', '24:00'],
      ['2026-12-29', '12:60'],
      ['2026-12-29', '9:00'],
      ['', '19:00'],
      ['2026-12-29', ''],
    ];

    for (const [dateKey, timeStr] of invalidInputs) {
      assert.equal(
        fromVnDateAndTime(dateKey, timeStr),
        null,
        `expected null for (${dateKey}, ${timeStr})`
      );
    }
  });
});

describe('SPEC §3: VN date getters & formatters', () => {
  it('getVnTodayDateKey and getVnCurrentYearMonth respect UTC+7 boundary', () => {
    const beforeMidnightVn = new Date('2026-12-31T16:59:59.000Z');
    assert.equal(getVnTodayDateKey(beforeMidnightVn), '2026-12-31');
    assert.deepEqual(getVnCurrentYearMonth(beforeMidnightVn), { year: 2026, month: 12 });

    const atMidnightVn = new Date('2026-12-31T17:00:00.000Z');
    assert.equal(getVnTodayDateKey(atMidnightVn), '2027-01-01');
    assert.deepEqual(getVnCurrentYearMonth(atMidnightVn), { year: 2027, month: 1 });
  });

  it('formatVnFullDate formats deterministic Vietnamese weekday + DD/MM/YYYY', () => {
    const cases: Array<[string, string]> = [
      ['2026-12-27', 'Chủ Nhật, 27/12/2026'],
      ['2026-12-28', 'Thứ Hai, 28/12/2026'],
      ['2026-12-29', 'Thứ Ba, 29/12/2026'],
      ['2026-12-30', 'Thứ Tư, 30/12/2026'],
      ['2026-12-31', 'Thứ Năm, 31/12/2026'],
      ['2027-01-01', 'Thứ Sáu, 01/01/2027'],
      ['2027-01-02', 'Thứ Bảy, 02/01/2027'],
    ];

    for (const [dateKey, expected] of cases) {
      assert.equal(formatVnFullDate(dateKey), expected);
    }
    assert.equal(formatVnFullDate('invalid-key'), 'invalid-key');
  });

  it('formatVnDayMonth formats DD/MM', () => {
    assert.equal(formatVnDayMonth('2026-12-29'), '29/12');
    assert.equal(formatVnDayMonth('2027-01-05'), '05/01');
    assert.equal(formatVnDayMonth('bad'), 'bad');
  });
});

describe('SPEC §3: buildCalendarGridDays (Monday-first T2 -> CN)', () => {
  it('builds Dec 2026 as 35 cells from Mon 2026-11-30 to Sun 2027-01-03 with isCurrentMonth & isToday', () => {
    const cells = buildCalendarGridDays(2026, 12, '2026-12-29');

    assert.equal(cells.length, 35);
    assert.equal(cells[0]?.dateKey, '2026-11-30');
    assert.equal(cells[0]?.dayNumber, 30);
    assert.equal(cells[0]?.isCurrentMonth, false);
    assert.equal(cells[0]?.isToday, false);

    assert.equal(cells[1]?.dateKey, '2026-12-01');
    assert.equal(cells[1]?.isCurrentMonth, true);

    assert.equal(cells[31]?.dateKey, '2026-12-31');
    assert.equal(cells[31]?.isCurrentMonth, true);

    assert.equal(cells[34]?.dateKey, '2027-01-03');
    assert.equal(cells[34]?.dayNumber, 3);
    assert.equal(cells[34]?.isCurrentMonth, false);

    const todayCells = cells.filter((c) => c.isToday);
    assert.equal(todayCells.length, 1);
    assert.equal(todayCells[0]?.dateKey, '2026-12-29');

    const currentMonthCells = cells.filter((c) => c.isCurrentMonth);
    assert.equal(currentMonthCells.length, 31);
  });

  it('builds Feb 2026 and 6-row months (Aug 2026) in multiples of 7 aligned Mon -> Sun', () => {
    const expectedUtcDays = [1, 2, 3, 4, 5, 6, 0];

    // Feb 2026 starts on Sunday -> 6 leading days + 28 days + 1 trailing = 35 cells
    const febCells = buildCalendarGridDays(2026, 2, '2026-02-14');
    assert.equal(febCells.length, 35);
    assert.equal(febCells.length % 7, 0);
    assert.equal(febCells[0]?.dateKey, '2026-01-26');
    assert.equal(febCells[34]?.dateKey, '2026-03-01');
    assert.equal(febCells.filter((c) => c.isCurrentMonth).length, 28);

    // Aug 2026 starts on Saturday -> 5 leading days + 31 days + 6 trailing = 42 cells (6 rows)
    const augCells = buildCalendarGridDays(2026, 8, '2026-08-01');
    assert.equal(augCells.length, 42);
    assert.equal(augCells.length % 7, 0);
    assert.equal(augCells[0]?.dateKey, '2026-07-27');
    assert.equal(augCells[41]?.dateKey, '2026-09-06');
    assert.equal(augCells.filter((c) => c.isCurrentMonth).length, 31);

    for (const grid of [febCells, augCells]) {
      grid.forEach((cell, idx) => {
        const parts = cell.dateKey.split('-').map(Number);
        const utcDay = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
        assert.equal(utcDay, expectedUtcDays[idx % 7]);

        if (idx > 0) {
          const prevParts = grid[idx - 1].dateKey.split('-').map(Number);
          const prevMs = Date.UTC(prevParts[0], prevParts[1] - 1, prevParts[2]);
          const currMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
          assert.equal(currMs - prevMs, 24 * 60 * 60 * 1000);
        }
      });
    }
  });
});

describe('SPEC §3: matchesCalendarTierFilter', () => {
  const matrix: Array<{
    tier: string | null | undefined;
    filter: CalendarTierFilter;
    expected: boolean;
  }> = [
    { tier: 'weekly', filter: 'all', expected: true },
    { tier: 'monthly', filter: 'all', expected: true },
    { tier: 'major', filter: 'all', expected: true },
    { tier: 'fun', filter: 'all', expected: true },
    { tier: 'weekly', filter: 'weekly', expected: true },
    { tier: 'monthly', filter: 'weekly', expected: false },
    { tier: null, filter: 'weekly', expected: true },
    { tier: undefined, filter: 'weekly', expected: true },
    { tier: 'monthly', filter: 'monthly', expected: true },
    { tier: 'weekly', filter: 'monthly', expected: false },
    { tier: 'major', filter: 'special', expected: true },
    { tier: 'fun', filter: 'special', expected: true },
    { tier: 'weekly', filter: 'special', expected: false },
    { tier: 'monthly', filter: 'special', expected: false },
  ];

  for (const tc of matrix) {
    it(`tier=${String(tc.tier)} filter=${tc.filter} -> ${tc.expected}`, () => {
      assert.equal(matchesCalendarTierFilter(tc.tier, tc.filter), tc.expected);
    });
  }
});

describe('SPEC §3: computeMonthCalendarStats', () => {
  it('computes monthTotal, upcoming/ongoing counts, nearestUpcoming >= now, and unique month/season players', () => {
    const p1 = makePlayer('p1');
    const p2 = makePlayer('p2');
    const p3 = makePlayer('p3');
    const p4 = makePlayer('p4');

    const tournaments: Tournament[] = [
      // Past completed tournament in Nov 2026 (different month, same season)
      makeTournament({
        documentId: 't-nov',
        name: 'Nov Weekly',
        status: 'completed',
        start_date: '2026-11-20T12:00:00.000Z',
        round_scores: [makeRoundScore(1, p1), makeRoundScore(2, p4)],
      }),
      // Dec 2026 ongoing tournament
      makeTournament({
        documentId: 't-dec-live',
        name: 'Dec Live Cup',
        status: 'ongoing',
        start_date: '2026-12-10T12:00:00.000Z', // 19:00 VN
        round_scores: [makeRoundScore(3, p1), makeRoundScore(4, p2), makeRoundScore(5, p1)],
      }),
      // Dec 2026 upcoming tournament earlier than `now` (should be skipped when a future one exists)
      makeTournament({
        documentId: 't-dec-past-upcoming',
        name: 'Dec Past Scheduled',
        status: 'upcoming',
        start_date: '2026-12-05T12:00:00.000Z',
        round_scores: [],
      }),
      // Dec 2026 future upcoming tournaments (unsorted input order)
      makeTournament({
        documentId: 't-dec-up-2',
        name: 'Dec Later Weekly',
        status: 'upcoming',
        start_date: '2026-12-28T17:00:00.000Z', // 2026-12-29 00:00 VN
      }),
      makeTournament({
        documentId: 't-dec-up-1',
        name: 'Dec Nearest Weekly',
        status: 'upcoming',
        start_date: '2026-12-20T12:30:00.000Z', // 2026-12-20 19:30 VN
        round_scores: [makeRoundScore(6, p3)],
      }),
    ];

    const now = new Date('2026-12-10T13:00:00.000Z');
    const stats = computeMonthCalendarStats(tournaments, 2026, 12, now);

    assert.equal(stats.monthTotal, 4);
    assert.equal(stats.upcomingCount, 3);
    assert.deepEqual(stats.nearestUpcoming, {
      name: 'Dec Nearest Weekly',
      dateKey: '2026-12-20',
      time: '19:30',
    });
    assert.equal(stats.ongoingCount, 1);
    assert.equal(stats.firstOngoingName, 'Dec Live Cup');
    assert.equal(stats.monthPlayersCount, 3); // p1, p2, p3
    assert.equal(stats.tournamentsWithPlayersCount, 2); // t-dec-live & t-dec-up-1
    assert.equal(stats.seasonPlayersCount, 4); // p1, p2, p3, p4 across Nov + Dec
  });

  it('handles upcoming tournaments with no round_scores safely and returns 0 player counts', () => {
    const tournaments: Tournament[] = [
      makeTournament({
        documentId: 't-empty-array',
        name: 'Upcoming No Scores Array',
        status: 'upcoming',
        start_date: '2026-12-12T13:00:00.000Z',
        round_scores: [],
      }),
      makeTournament({
        documentId: 't-undefined',
        name: 'Upcoming Undefined Scores',
        status: 'upcoming',
        start_date: '2026-12-19T13:00:00.000Z',
        round_scores: undefined,
      }),
      makeTournament({
        documentId: 't-missing-player',
        name: 'Upcoming Null Player Score',
        status: 'upcoming',
        start_date: '2026-12-26T13:00:00.000Z',
        round_scores: [makeRoundScore(1, null)],
      }),
    ];

    const stats = computeMonthCalendarStats(
      tournaments,
      2026,
      12,
      new Date('2026-12-01T00:00:00.000Z')
    );

    assert.equal(stats.monthTotal, 3);
    assert.equal(stats.upcomingCount, 3);
    assert.equal(stats.ongoingCount, 0);
    assert.equal(stats.firstOngoingName, null);
    assert.equal(stats.monthPlayersCount, 0);
    assert.equal(stats.tournamentsWithPlayersCount, 0);
    assert.equal(stats.seasonPlayersCount, 0);
    assert.deepEqual(stats.nearestUpcoming, {
      name: 'Upcoming No Scores Array',
      dateKey: '2026-12-12',
      time: '20:00',
    });
  });

  it('falls back to earliest upcoming in viewed month when all upcoming are before now, and honors seasonTotalPlayersFallback', () => {
    const p1 = makePlayer('p1');
    const tournaments: Tournament[] = [
      makeTournament({
        documentId: 't-1',
        name: 'Early Dec',
        status: 'upcoming',
        start_date: '2026-12-02T12:00:00.000Z',
        round_scores: [makeRoundScore(1, p1)],
      }),
      makeTournament({
        documentId: 't-2',
        name: 'Mid Dec',
        status: 'upcoming',
        start_date: '2026-12-09T12:00:00.000Z',
      }),
    ];

    const lateNow = new Date('2026-12-25T00:00:00.000Z');

    const withPositiveFallback = computeMonthCalendarStats(tournaments, 2026, 12, lateNow, 42);
    assert.deepEqual(withPositiveFallback.nearestUpcoming, {
      name: 'Early Dec',
      dateKey: '2026-12-02',
      time: '19:00',
    });
    assert.equal(withPositiveFallback.seasonPlayersCount, 42);

    const withZeroFallback = computeMonthCalendarStats(tournaments, 2026, 12, lateNow, 0);
    assert.equal(withZeroFallback.seasonPlayersCount, 1);

    const withInvalidFallback = computeMonthCalendarStats(
      tournaments,
      2026,
      12,
      lateNow,
      Number.NaN
    );
    assert.equal(withInvalidFallback.seasonPlayersCount, 1);
  });
});
