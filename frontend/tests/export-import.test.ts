import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCsv,
  buildLeaderboardPrintHtml,
  buildScheduleExportFilename,
  buildSchedulePrintHtml,
  exportLeaderboardToCsv,
  exportLeaderboardToJson,
  exportScheduleToCsv,
  exportScheduleToJson,
  extractAvailableScheduleMonths,
  filterTournamentsByDateRange,
  filterTournamentsByMonths,
  parseCsv,
  parseLeaderboardImportContent,
  parseScheduleImportContent,
} from '../utils/exportImport.ts';
import type { LeaderboardResponse, Tournament } from '../types/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(frontendRoot, relPath), 'utf8');
}

describe('Export & Import utilities (Schedule & Leaderboard)', () => {
  it('round-trips quoted CSV values with commas and newlines cleanly', () => {
    const csv = buildCsv(
      ['Name', 'Note'],
      [['Edison, Special', 'Line 1\nLine "2"']]
    );
    const parsed = parseCsv(csv);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].Name, 'Edison, Special');
    assert.equal(parsed.rows[0].Note, 'Line 1\nLine "2"');
  });

  it('exports schedule to CSV, JSON, and ICS and round-trips via parseScheduleImportContent', () => {
    const sampleTours: Tournament[] = [
      {
        id: 1,
        documentId: 't1',
        name: 'HAT Weekly #1',
        slug: 'hat-weekly-1',
        start_date: '2027-01-10T07:30:00.000Z', // 14:30 VN
        status: 'upcoming',
        tier: 'weekly',
        format: 'hat',
        total_rounds: 0,
        challonge_url: 'https://challonge.com/hat_01',
        challonge_slug: 'hat_01',
      },
    ];

    const csv = exportScheduleToCsv(sampleTours);
    const parsedCsv = parseScheduleImportContent(csv, 'schedule.csv');
    assert.equal(parsedCsv.error, undefined);
    assert.equal(parsedCsv.rows.length, 1);
    assert.equal(parsedCsv.rows[0].valid, true);
    assert.equal(parsedCsv.rows[0].name, 'HAT Weekly #1');
    assert.equal(parsedCsv.rows[0].dateKey, '2027-01-10');
    assert.equal(parsedCsv.rows[0].timeStr, '14:30');
    assert.equal(parsedCsv.rows[0].format, 'hat');
    assert.equal(parsedCsv.rows[0].challonge_slug, 'hat_01');

    const json = exportScheduleToJson(sampleTours, { seasonName: 'Q1' });
    const parsedJson = parseScheduleImportContent(json, 'schedule.json');
    assert.equal(parsedJson.rows.length, 1);
    assert.equal(parsedJson.rows[0].valid, true);
    assert.equal(parsedJson.rows[0].start_date, '2027-01-10T07:30:00.000Z');

    const html = buildSchedulePrintHtml(sampleTours, { seasonName: 'Q1' });
    assert.match(html, /Mahado Score — Lịch Giải Đấu/);
    assert.match(html, /HAT Weekly #1/);
    assert.match(html, /Tháng 01 \/ 2027/);
  });

  it('exports leaderboard to CSV and JSON and round-trips via parseLeaderboardImportContent', () => {
    const sampleLb: LeaderboardResponse = {
      format: 'all',
      season: {
        id: 1,
        documentId: 's1',
        name: 'Quý 1 - 2027',
        slug: 'quy-1-2027',
        status: 'active',
      },
      stats: {
        total_players: 1,
        total_tournaments: 1,
        completed_tournaments: 1,
        ongoing_tournaments: 0,
        total_matches: 5,
      },
      leaderboard: [
        {
          rank: 1,
          player: {
            id: 1,
            documentId: 'p1',
            name: 'Lê Chu Thanh Phong',
            nickname: 'Phong',
            challonge_username: 'phong_lc',
            avatar_url: null,
          },
          total_points: 4.5,
          base_points: 4.0,
          bonus_points: 0.5,
          tournaments_played: 1,
          wins: 4,
          draws: 0,
          losses: 1,
          byes: 0,
          win_rate: 80,
          byFormat: {
            edison: {
              points: 4.5,
              base_points: 4.0,
              bonus_points: 0.5,
              wins: 4,
              draws: 0,
              losses: 1,
              byes: 0,
              win_rate: 80,
              tournaments_count: 1,
            },
          },
          tournaments: [],
        },
      ],
    };

    const csv = exportLeaderboardToCsv(sampleLb);
    const parsedCsv = parseLeaderboardImportContent(csv, 'lb.csv');
    assert.equal(parsedCsv.rows.length, 1);
    assert.equal(parsedCsv.rows[0].valid, true);
    assert.equal(parsedCsv.rows[0].name, 'Lê Chu Thanh Phong');
    assert.equal(parsedCsv.rows[0].wins, 4);
    assert.equal(parsedCsv.rows[0].losses, 1);
    assert.equal(parsedCsv.rows[0].total_points, 4.5);

    const json = exportLeaderboardToJson(sampleLb);
    const parsedJson = parseLeaderboardImportContent(json, 'lb.json');
    assert.equal(parsedJson.rows.length, 1);
    assert.equal(parsedJson.rows[0].valid, true);
    assert.equal(parsedJson.rows[0].challonge_username, 'phong_lc');
    assert.equal(parsedJson.rows[0].total_points, 4.5);

    const lbHtml = buildLeaderboardPrintHtml(sampleLb);
    assert.match(lbHtml, /Mahado Score — Bảng Xếp Hạng/);
    assert.match(lbHtml, /Lê Chu Thanh Phong/);
  });

  it('extracts available months and filters multi-month schedule export cleanly', () => {
    const tours: Tournament[] = [
      {
        id: 1,
        documentId: 't1',
        name: 'Dec Cup',
        slug: 'dec-cup',
        start_date: '2026-12-20T12:00:00.000Z',
        status: 'completed',
        total_rounds: 4,
      },
      {
        id: 2,
        documentId: 't2',
        name: 'Jan Cup',
        slug: 'jan-cup',
        start_date: '2027-01-10T07:30:00.000Z',
        status: 'upcoming',
        total_rounds: 0,
      },
      {
        id: 3,
        documentId: 't3',
        name: 'Mar Cup',
        slug: 'mar-cup',
        start_date: '2027-03-05T12:00:00.000Z',
        status: 'upcoming',
        total_rounds: 4,
      },
    ];

    const months = extractAvailableScheduleMonths(tours, '2027-02');
    assert.deepEqual(
      months.map((m) => [m.monthKey, m.count]),
      [
        ['2026-12', 1],
        ['2027-01', 1],
        ['2027-02', 0],
        ['2027-03', 1],
      ]
    );

    const multi = filterTournamentsByMonths(tours, ['2027-01', '2027-03']);
    assert.deepEqual(
      multi.map((t) => t.name),
      ['Jan Cup', 'Mar Cup']
    );

    assert.equal(buildScheduleExportFilename(['2027-01'], 'csv'), 'mahado-schedule-2027-01.csv');
    assert.equal(
      buildScheduleExportFilename(['2027-03', '2027-01'], 'json'),
      'mahado-schedule-2027-01_to_2027-03-2thang.json'
    );
    assert.equal(
      buildScheduleExportFilename(['2027-01'], 'csv', '2027-01-05', '2027-03-10'),
      'mahado-schedule-2027-01-05_to_2027-03-10.csv'
    );

    const exactRange = filterTournamentsByDateRange(tours, '2027-01-01', '2027-02-28');
    assert.deepEqual(
      exactRange.map((t) => t.name),
      ['Jan Cup']
    );
  });

  it('gates Import UI strictly behind auth.isAdmin / isAdmin on calendar and leaderboard', () => {
    const toolbar = readFrontend('components/calendar/CalendarToolbar.vue');
    const calendarPage = readFrontend('pages/calendar.vue');
    const exportModal = readFrontend('components/calendar/ScheduleExportModal.vue');
    const adminPage = readFrontend('pages/admin/index.vue');
    const leaderboardPage = readFrontend('pages/leaderboard.vue');

    assert.match(exportModal, /selectedMonths\.includes\(opt\.monthKey\)/);
    assert.match(exportModal, /exportSeasonId/);
    assert.match(exportModal, /watch\(\[dateFrom, dateTo\]/);
    assert.match(exportModal, /filterTournamentsByDateRange/);
    assert.doesNotMatch(exportModal, /Áp dụng khoảng/);
    assert.match(adminPage, /seasonForm\.startDateKey/);
    assert.match(adminPage, /seasonForm\.endDateKey/);
    assert.match(calendarPage, /<ScheduleExportModal/);
    assert.match(toolbar, /<div v-if="isAdmin"[\s\S]*@click="emit\('import'\)"/);
    assert.match(calendarPage, /<ScheduleImportModal[\s\S]*v-if="auth\.isAdmin"/);
    assert.match(leaderboardPage, /v-if="auth\.isAdmin"[\s\S]*Import BXH/);
    assert.match(leaderboardPage, /<LeaderboardImportModal[\s\S]*v-if="auth\.isAdmin"/);
  });
});
