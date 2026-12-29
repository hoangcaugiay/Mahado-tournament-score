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
import type { LeaderboardResponse, Season, Tournament } from '../types/index.ts';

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

describe('Season metadata export, import parsing & store sync contracts', () => {
  const seasonQ1: Season = {
    id: 1,
    documentId: 's-q1',
    name: 'Quý 1 - 2027',
    slug: 'quy-1-2027',
    start_date: '2027-01-01T00:00:00.000Z',
    end_date: '2027-03-31T23:59:00.000Z',
    status: 'active',
    description: 'Mùa giải Q1 (Đầy đủ metadata)',
  };

  const seasonQ2Empty: Season = {
    id: 2,
    documentId: 's-q2',
    name: 'Quý 2 - 2027',
    slug: 'quy-2-2027',
    start_date: '2027-04-01T00:00:00.000Z',
    end_date: '2027-06-30T23:59:00.000Z',
    status: 'upcoming',
    description: 'Mùa chưa có giải đấu',
  };

  it('exports 14-column CSV with enriched season metadata and round-trips full ISO-8601 + date-only UTC+7 normalization', () => {
    const tours: Tournament[] = [
      {
        id: 10,
        documentId: 't-10',
        name: 'Edison Q1 #1',
        slug: 'edison-q1-1',
        start_date: '2027-01-10T07:30:00.000Z',
        status: 'upcoming',
        tier: 'weekly',
        format: 'edison',
        total_rounds: 4,
        challonge_url: 'https://challonge.com/edison_q1_1',
        challonge_slug: 'edison_q1_1',
        // Partial tournament season object enriched via options.seasons
        season: {
          id: 1,
          documentId: 's-q1',
          name: 'Quý 1 - 2027',
          slug: '',
          status: undefined as unknown as Season['status'],
        },
      },
    ];

    const csv = exportScheduleToCsv(tours, { seasons: [seasonQ1, seasonQ2Empty] });
    const rawCsv = parseCsv(csv);
    assert.deepEqual(rawCsv.headers, [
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
    ]);
    assert.equal(rawCsv.rows.length, 1);
    assert.equal(rawCsv.rows[0]['Slug mùa giải'], 'quy-1-2027');
    assert.equal(rawCsv.rows[0]['Trạng thái mùa'], 'active');

    const parsed = parseScheduleImportContent(csv, 'schedule.csv');
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].valid, true);
    assert.equal(parsed.rows[0].season, 'Quý 1 - 2027');
    assert.equal(parsed.rows[0].season_slug, 'quy-1-2027');
    assert.deepEqual(parsed.rows[0].season_meta, {
      name: 'Quý 1 - 2027',
      slug: 'quy-1-2027',
      start_date: '2027-01-01T00:00:00.000Z',
      end_date: '2027-03-31T23:59:00.000Z',
      status: 'active',
      description: 'Mùa giải Q1 (Đầy đủ metadata)',
    });
    assert.equal(parsed.seasons?.length, 1);

    // Date-only season dates in CSV normalize via UTC+7, while invalid dates fall back to null
    const dateOnlyCsv = buildCsv(
      [
        'Tên giải đấu',
        'Ngày (UTC+7)',
        'Giờ (UTC+7)',
        'Mùa giải',
        'Slug mùa giải',
        'Ngày bắt đầu mùa',
        'Ngày kết thúc mùa',
        'Trạng thái mùa',
      ],
      [
        ['Tour DateOnly', '2027-05-10', '19:30', 'Mùa DateOnly', 'mua-dateonly', '2027-05-01', '31/05/2027', 'upcoming'],
        ['Tour BadSeasonDate', '2027-06-10', '19:30', 'Mùa BadDate', 'mua-baddate', 'invalid-date', 'not-a-date', 'ended'],
      ]
    );
    const parsedDateOnly = parseScheduleImportContent(dateOnlyCsv, 'dateonly.csv');
    assert.equal(parsedDateOnly.rows.length, 2);
    assert.equal(parsedDateOnly.rows[0].valid, true);
    // 2027-05-01 00:00 UTC+7 = 2027-04-30T17:00:00.000Z
    assert.equal(parsedDateOnly.rows[0].season_meta?.start_date, '2027-04-30T17:00:00.000Z');
    // 2027-05-31 23:59 UTC+7 = 2027-05-31T16:59:00.000Z
    assert.equal(parsedDateOnly.rows[0].season_meta?.end_date, '2027-05-31T16:59:00.000Z');
    assert.equal(parsedDateOnly.rows[1].valid, true);
    assert.equal(parsedDateOnly.rows[1].season_meta?.start_date, null);
    assert.equal(parsedDateOnly.rows[1].season_meta?.end_date, null);
    assert.equal(parsedDateOnly.rows[1].season_meta?.status, 'ended');
  });

  it('exports JSON with top-level seasons[] (all-seasons empty seasons vs single-season filtering) and backward-compatible item fields', () => {
    const tours: Tournament[] = [
      {
        id: 1,
        documentId: 't1',
        name: 'Q1 Opener',
        slug: 'q1-opener',
        start_date: '2027-01-10T07:30:00.000Z',
        status: 'upcoming',
        tier: 'weekly',
        format: 'edison',
        total_rounds: 4,
        season: seasonQ1,
      },
    ];

    // 1) All-seasons export includes empty seasonQ2Empty
    const allJsonText = exportScheduleToJson(tours, {
      seasonName: 'Tất cả mùa giải',
      seasons: [seasonQ1, seasonQ2Empty],
    });
    const allObj = JSON.parse(allJsonText);
    assert.equal(allObj.type, 'mahado_schedule');
    assert.equal(allObj.tournaments[0].season, 'Quý 1 - 2027');
    assert.equal(typeof allObj.tournaments[0].season, 'string');
    assert.equal(allObj.tournaments[0].season_slug, 'quy-1-2027');
    assert.equal(allObj.seasons.length, 2);
    assert.deepEqual(
      allObj.seasons.map((s: any) => s.slug),
      ['quy-1-2027', 'quy-2-2027']
    );

    const parsedAll = parseScheduleImportContent(allJsonText, 'all.json');
    assert.equal(parsedAll.error, undefined);
    assert.equal(parsedAll.seasons?.length, 2);
    assert.equal(parsedAll.rows[0].season_slug, 'quy-1-2027');
    assert.equal(parsedAll.rows[0].season_meta?.description, 'Mùa giải Q1 (Đầy đủ metadata)');

    // 2) Single-season export excludes unrelated seasons
    const singleJsonText = exportScheduleToJson(tours, {
      seasonName: seasonQ1.name,
      season: seasonQ1,
    });
    const singleObj = JSON.parse(singleJsonText);
    assert.equal(singleObj.seasons.length, 1);
    assert.equal(singleObj.seasons[0].slug, 'quy-1-2027');

    // 3) Season-only JSON (0 tournaments, non-empty seasons[]) parses cleanly without error
    const seasonsOnlyJson = exportScheduleToJson([], {
      seasonName: seasonQ2Empty.name,
      season: seasonQ2Empty,
    });
    const parsedSeasonsOnly = parseScheduleImportContent(seasonsOnlyJson, 'seasons-only.json');
    assert.equal(parsedSeasonsOnly.error, undefined);
    assert.equal(parsedSeasonsOnly.rows.length, 0);
    assert.equal(parsedSeasonsOnly.seasons?.length, 1);
    assert.equal(parsedSeasonsOnly.seasons?.[0].slug, 'quy-2-2027');
  });

  it('maintains 100% backward compatibility with legacy 9-column CSV and legacy JSON formats', () => {
    // Legacy 9-column CSV
    const legacyCsv = buildCsv(
      ['Tên giải đấu', 'Ngày (UTC+7)', 'Giờ (UTC+7)', 'Mùa giải', 'Ngạch', 'Format', 'Trạng thái', 'Số round', 'Link Challonge'],
      [['Legacy CSV Cup', '2025-11-15', '19:30', 'Mùa Cũ 2025', 'weekly', 'edison', 'completed', '4', '']]
    );
    const parsedLegacyCsv = parseScheduleImportContent(legacyCsv, 'legacy.csv');
    assert.equal(parsedLegacyCsv.error, undefined);
    assert.equal(parsedLegacyCsv.seasons, undefined);
    assert.equal(parsedLegacyCsv.rows.length, 1);
    assert.equal(parsedLegacyCsv.rows[0].valid, true);
    assert.equal(parsedLegacyCsv.rows[0].season, 'Mùa Cũ 2025');
    assert.equal(parsedLegacyCsv.rows[0].season_slug, null);
    assert.equal(parsedLegacyCsv.rows[0].season_meta, null);

    // Legacy JSON object (no seasons[] array)
    const legacyJsonObj = JSON.stringify({
      type: 'mahado_schedule',
      version: 1,
      tournaments: [
        {
          name: 'Legacy JSON Cup',
          start_date: '2025-11-20T12:30:00.000Z',
          season: 'Mùa Cũ 2025',
          tier: 'monthly',
          format: 'hat',
          status: 'completed',
          total_rounds: 5,
        },
      ],
    });
    const parsedLegacyJson = parseScheduleImportContent(legacyJsonObj, 'legacy.json');
    assert.equal(parsedLegacyJson.error, undefined);
    assert.equal(parsedLegacyJson.seasons, undefined);
    assert.equal(parsedLegacyJson.rows[0].valid, true);
    assert.equal(parsedLegacyJson.rows[0].season, 'Mùa Cũ 2025');
    assert.equal(parsedLegacyJson.rows[0].season_slug, null);
    assert.equal(parsedLegacyJson.rows[0].season_meta, null);

    // Legacy raw JSON array
    const legacyJsonArray = JSON.stringify([
      {
        name: 'Legacy Array Cup',
        start_date: '2025-12-01T12:30:00.000Z',
        season: 'Mùa Array',
      },
    ]);
    const parsedArray = parseScheduleImportContent(legacyJsonArray, 'array.json');
    assert.equal(parsedArray.error, undefined);
    assert.equal(parsedArray.rows[0].valid, true);
    assert.equal(parsedArray.rows[0].season, 'Mùa Array');
    assert.equal(parsedArray.rows[0].season_meta, null);
  });

  it('merges season metadata order-independently across sparse and rich rows in JSON and CSV', () => {
    const jsonText = JSON.stringify({
      tournaments: [
        {
          name: 'Giải 1 (Sparse Row)',
          start_date: '2027-07-04T12:00:00.000Z',
          season: 'Quý 3 - 2027',
        },
        {
          name: 'Giải 2 (Rich Row)',
          start_date: '2027-07-11T12:00:00.000Z',
          season: 'quý 3 - 2027',
          season_slug: 'quy-3-2027',
          season_start_date: '2027-07-01T00:00:00.000Z',
          season_end_date: '2027-09-30T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Merged from row 2',
        },
      ],
    });
    const parsedJson = parseScheduleImportContent(jsonText, 'order.json');
    assert.equal(parsedJson.seasons?.length, 1);
    assert.equal(parsedJson.rows[0].season_slug, 'quy-3-2027');
    assert.equal(parsedJson.rows[0].season_meta?.status, 'active');
    assert.equal(parsedJson.rows[0].season_meta?.description, 'Merged from row 2');
    assert.equal(parsedJson.rows[1].season_slug, 'quy-3-2027');

    const csvText = buildCsv(
      [
        'Tên giải đấu',
        'Ngày (UTC+7)',
        'Giờ (UTC+7)',
        'Mùa giải',
        'Slug mùa giải',
        'Ngày bắt đầu mùa',
        'Trạng thái mùa',
        'Mô tả mùa giải',
      ],
      [
        ['CSV Row 1', '2027-07-04', '19:00', 'Quý 3 - 2027', '', '', '', ''],
        ['CSV Row 2', '2027-07-11', '19:00', 'quý 3 - 2027', 'quy-3-2027', '2027-07-01T00:00:00.000Z', 'active', 'CSV merged'],
      ]
    );
    const parsedCsv = parseScheduleImportContent(csvText, 'order.csv');
    assert.equal(parsedCsv.seasons?.length, 1);
    assert.equal(parsedCsv.rows[0].season_slug, 'quy-3-2027');
    assert.equal(parsedCsv.rows[0].season_meta?.description, 'CSV merged');
  });

  it('verifies ScheduleExportModal.vue, ScheduleImportModal.vue, and useApi.ts season metadata & store refresh wiring', () => {
    const exportModal = readFrontend('components/calendar/ScheduleExportModal.vue');
    const importModal = readFrontend('components/calendar/ScheduleImportModal.vue');
    const useApi = readFrontend('composables/useApi.ts');

    // ScheduleExportModal passes seasons / selectedSeasonObj
    assert.match(exportModal, /exportScheduleToCsv\(list,\s*\{\s*seasons:\s*props\.seasons\s*\}\)/);
    assert.match(
      exportModal,
      /exportScheduleToJson\(list,\s*\{[\s\S]*season:\s*selectedSeasonObj\.value[\s\S]*seasons:\s*exportSeasonId\.value\s*\?\s*undefined\s*:\s*props\.seasons[\s\S]*\}\)/
    );

    // ScheduleImportModal imports useSeasonsStore and refreshes seasonsStore BEFORE emit('imported', res)
    assert.match(importModal, /import\s*\{\s*useSeasonsStore\s*\}\s*from\s*'~\/stores\/seasons'/);
    assert.match(importModal, /const\s+seasonsStore\s*=\s*useSeasonsStore\(\)/);
    assert.match(
      importModal,
      /await\s+api\.importSchedule\([\s\S]*\);\s*try\s*\{\s*await\s+seasonsStore\.fetchSeasons\(true\);\s*\}\s*catch\s*\{[\s\S]*\}\s*emit\('imported',\s*res\)/
    );

    // Override mode omits seasons[] and per-item season metadata; non-override sends them
    assert.match(importModal, /const\s+isOverride\s*=\s*Boolean\(targetSeasonId\.value\)/);
    assert.match(importModal, /if\s*\(targetSeasonId\.value\)\s*return\s+undefined;/);
    assert.match(
      importModal,
      /\.\.\.\(isOverride\s*\|\|\s*!seasonsToSend\.value\?\.length[\s\S]*\?\s*\{\}\s*:\s*\{\s*seasons:\s*seasonsToSend\.value\s*\}\)/
    );
    assert.match(
      importModal,
      /canImport\s*=\s*computed\(\s*\(\)\s*=>\s*validRows\.value\.length\s*>\s*0\s*\|\|\s*\(seasonsToSend\.value\?\.length\s*\?\?\s*0\)\s*>\s*0\s*\)/
    );

    // useApi.ts exposes seasons[] input & seasonsCreated/createdSeasons output types
    assert.match(useApi, /function\s+importSchedule\([\s\S]*seasons\?:\s*ExportedSeasonMeta\[\]/);
    assert.match(useApi, /seasonsCreated\?:\s*number;\s*createdSeasons\?:/);
  });

  it('F-CSV-EMPTY-DESC: falls back to options.seasons description when tournament.season.description is empty string', () => {
    const tour: Tournament = {
      id: 99,
      documentId: 't-99',
      name: 'Empty Desc Test',
      slug: 'empty-desc-test',
      start_date: '2027-01-10T07:30:00.000Z',
      status: 'upcoming',
      tier: 'weekly',
      format: 'edison',
      total_rounds: 4,
      season: {
        id: 1,
        documentId: 's-q1',
        name: 'Quý 1 - 2027',
        slug: 'quy-1-2027',
        status: 'active',
        description: '',
      },
    };

    const csv = exportScheduleToCsv([tour], { seasons: [seasonQ1] });
    const parsedCsv = parseCsv(csv);
    assert.equal(parsedCsv.rows[0]['Mô tả mùa giải'], 'Mùa giải Q1 (Đầy đủ metadata)');

    const json = exportScheduleToJson([tour], { seasons: [seasonQ1] });
    const jsonObj = JSON.parse(json);
    assert.equal(jsonObj.seasons[0].description, 'Mùa giải Q1 (Đầy đủ metadata)');
  });

  it('F-CLIENT-SLUG-AS-NAME: preserves empty name in JSON seasons[] entry with slug instead of fabricating name from slug', () => {
    const jsonText = JSON.stringify({
      seasons: [
        { slug: 'only-slug-season', status: 'active' },
        { name: '   ', slug: 'blank-name-season', status: 'upcoming' },
      ],
      tournaments: [],
    });

    const parsed = parseScheduleImportContent(jsonText, 'slug-only.json');
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.seasons?.length, 2);
    assert.equal(parsed.seasons?.[0].slug, 'only-slug-season');
    assert.equal(parsed.seasons?.[0].name, '');
    assert.equal(parsed.seasons?.[1].slug, 'blank-name-season');
    assert.equal(parsed.seasons?.[1].name, '');
  });

  it('F-MODAL-SEASON-ONLY-MONTH-FILTER & partial-error visibility: preserves season-only import with month filter and surfaces res.errors in calendar.vue', () => {
    const importModal = readFrontend('components/calendar/ScheduleImportModal.vue');
    const calendarPage = readFrontend('pages/calendar.vue');

    assert.match(
      importModal,
      /if\s*\(parsedRows\.value\.length === 0\s*\|\|\s*\(!rangeFrom\.value\s*&&\s*!rangeTo\.value\)\)\s*\{\s*return parsedSeasons\.value;\s*\}/
    );
    assert.match(importModal, /errors\?:\s*string\[\]/);
    assert.match(
      calendarPage,
      /async function handleScheduleImported\(res:\s*\{\s*message:\s*string;\s*errors\?:\s*string\[\]\s*\}\)[\s\S]*if\s*\(res\.errors\s*&&\s*res\.errors\.length > 0\)[\s\S]*showToast\('error',/
    );
  });
});
