/// <reference types="@strapi/strapi" />
/// <reference path="../types/generated/contentTypes.d.ts" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import tournamentControllerFactory from '../src/api/tournament/controllers/tournament';
import {
  buildRoundScoresFromStanding,
  ensureImportedSeasons,
  extractSeasonMetaFromScheduleItem,
  findMatchingSeason,
  loadAllSeasons,
  loadAllTournaments,
  mergeScheduleSeasonMetadata,
  normalizeImportSeasonStatus,
  parseOptionalIsoDate,
  sanitizeImportedScheduleItem,
  slugifySeasonName,
} from '../src/utils/import-helpers';

interface MockSeason {
  id: number;
  documentId: string;
  name: string;
  slug: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  description: string | null;
}

interface MockTournament {
  id: number;
  documentId: string;
  name: string;
  slug?: string;
  start_date: string;
  tier: string;
  format: string;
  status: string;
  total_rounds: number;
  challonge_url: string | null;
  challonge_slug: string | null;
  scoring_rule?: Record<string, number>;
  season?: string | null;
}

function createMockStrapi(seed?: {
  seasons?: Array<Partial<MockSeason> & { name: string }>;
  tournaments?: Array<Partial<MockTournament> & { name: string; start_date: string }>;
}) {
  let nextSeasonId = 1;
  const seasons: MockSeason[] = (seed?.seasons ?? []).map((s) => {
    const id = s.id ?? nextSeasonId++;
    if (id >= nextSeasonId) nextSeasonId = id + 1;
    return {
      id,
      documentId: s.documentId ?? `season-doc-${id}`,
      name: s.name,
      slug: s.slug ?? slugifySeasonName(s.name),
      start_date: s.start_date ?? null,
      end_date: s.end_date ?? null,
      status: s.status ?? 'upcoming',
      description: s.description ?? null,
    };
  });

  let nextTourId = 1;
  const tournaments: MockTournament[] = (seed?.tournaments ?? []).map((t) => {
    const id = t.id ?? nextTourId++;
    if (id >= nextTourId) nextTourId = id + 1;
    return {
      id,
      documentId: t.documentId ?? `tour-doc-${id}`,
      name: t.name,
      slug: t.slug ?? `tour-${id}`,
      start_date: t.start_date,
      tier: t.tier ?? 'weekly',
      format: t.format ?? 'edison',
      status: t.status ?? 'upcoming',
      total_rounds: t.total_rounds ?? 0,
      challonge_url: t.challonge_url ?? null,
      challonge_slug: t.challonge_slug ?? null,
      scoring_rule: t.scoring_rule,
      season: t.season ?? null,
    };
  });

  const calls = {
    seasonFindMany: [] as Array<{ start?: number; limit?: number; sort?: string[] }>,
    seasonCreate: [] as Array<Record<string, any>>,
    seasonUpdate: [] as Array<{ documentId: string; data: Record<string, any> }>,
    tournamentFindMany: [] as Array<{ start?: number; limit?: number; sort?: string[] }>,
    tournamentCreate: [] as Array<Record<string, any>>,
    tournamentUpdate: [] as Array<{ documentId: string; data: Record<string, any> }>,
  };

  const strapi: any = {
    contentType: () => ({}),
    service: () => ({}),
    documents(uid: string) {
      if (uid === 'api::season.season') {
        return {
          async findMany(params: { start?: number; limit?: number; sort?: string[] } = {}) {
            calls.seasonFindMany.push({
              start: params.start,
              limit: params.limit,
              sort: params.sort,
            });
            const list = [...seasons];
            const start = params.start ?? 0;
            const end = params.limit !== undefined ? start + params.limit : list.length;
            return list.slice(start, end).map((s) => ({ ...s }));
          },
          async create({ data }: { data: Record<string, any> }) {
            calls.seasonCreate.push({ ...data });
            const id = nextSeasonId++;
            const created: MockSeason = {
              id,
              documentId: `season-doc-${id}`,
              name: data.name,
              slug: data.slug ?? slugifySeasonName(data.name),
              start_date: data.start_date ?? null,
              end_date: data.end_date ?? null,
              status: data.status ?? 'upcoming',
              description: data.description ?? null,
            };
            seasons.push(created);
            return { ...created };
          },
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            calls.seasonUpdate.push({ documentId, data: { ...data } });
            const target = seasons.find((s) => s.documentId === documentId);
            if (!target) throw new Error(`Season not found: ${documentId}`);
            Object.assign(target, data);
            return { ...target };
          },
        };
      }

      if (uid === 'api::tournament.tournament') {
        return {
          async findMany(params: { start?: number; limit?: number; sort?: string[] } = {}) {
            calls.tournamentFindMany.push({
              start: params.start,
              limit: params.limit,
              sort: params.sort,
            });
            const list = [...tournaments];
            const start = params.start ?? 0;
            const end = params.limit !== undefined ? start + params.limit : list.length;
            return list.slice(start, end).map((t) => ({ ...t }));
          },
          async create({ data }: { data: Record<string, any> }) {
            calls.tournamentCreate.push({ ...data });
            const id = nextTourId++;
            const created: MockTournament = {
              id,
              documentId: `tour-doc-${id}`,
              name: data.name,
              start_date: data.start_date,
              tier: data.tier ?? 'weekly',
              format: data.format ?? 'edison',
              status: data.status ?? 'upcoming',
              total_rounds: data.total_rounds ?? 0,
              challonge_url: data.challonge_url ?? null,
              challonge_slug: data.challonge_slug ?? null,
              scoring_rule: data.scoring_rule,
              season: data.season ?? null,
            };
            tournaments.push(created);
            return { ...created };
          },
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            calls.tournamentUpdate.push({ documentId, data: { ...data } });
            const target = tournaments.find((t) => t.documentId === documentId);
            if (!target) throw new Error(`Tournament not found: ${documentId}`);
            Object.assign(target, data);
            return { ...target };
          },
        };
      }

      throw new Error(`Unexpected uid: ${uid}`);
    },
  };

  return { strapi, seasons, tournaments, calls };
}

function createMockCtx(body: unknown) {
  const ctx: any = {
    status: 200,
    body: undefined,
    request: { body },
    badRequest(message: string) {
      ctx.status = 400;
      ctx.body = { error: { status: 400, message } };
      return ctx.body;
    },
  };
  return ctx;
}

async function runImportSchedule(strapi: any, body: unknown) {
  const ctrl = tournamentControllerFactory({ strapi });
  const ctx = createMockCtx(body);
  const res = (await ctrl.importSchedule(ctx)) as any;
  return { ctx, res };
}

describe('Schedule & Leaderboard import helpers', () => {
  it('sanitizes valid schedule items and extracts Challonge slug', () => {
    const res = sanitizeImportedScheduleItem({
      name: '  HAT Weekly #5 ',
      start_date: '2027-01-10T07:30:00.000Z',
      tier: 'monthly',
      format: 'HAT',
      status: 'upcoming',
      total_rounds: 4,
      challonge_url: 'https://challonge.com/hat_weekly_05',
    });

    assert.equal(res.valid, true);
    assert.equal(res.data?.name, 'HAT Weekly #5');
    assert.equal(res.data?.format, 'hat');
    assert.equal(res.data?.tier, 'monthly');
    assert.equal(res.data?.challonge_slug, 'hat_weekly_05');
  });

  it('rejects schedule item with short name or invalid date', () => {
    assert.equal(
      sanitizeImportedScheduleItem({ name: 'A', start_date: '2027-01-10T07:30:00Z' }).valid,
      false
    );
    assert.equal(
      sanitizeImportedScheduleItem({ name: 'Valid Name', start_date: 'not-a-date' }).valid,
      false
    );
  });

  it('builds round_scores matching W-D-L counts and exact total_points including bonus', () => {
    const rows = buildRoundScoresFromStanding({
      name: 'Phong',
      wins: 3,
      draws: 1,
      losses: 1,
      total_points: 5.5, // 3*1 + 1*0.5 = 3.5 base + 2 bonus
    });

    assert.equal(rows.length, 5);
    assert.equal(rows.filter((r) => r.result === 'win').length, 3);
    assert.equal(rows.filter((r) => r.result === 'draw').length, 1);
    assert.equal(rows.filter((r) => r.result === 'loss').length, 1);

    const totalSum = rows.reduce((s, r) => s + r.points, 0);
    assert.equal(totalSum, 5.5);
  });

  it('handles 0-match imported player with points cleanly', () => {
    const rows = buildRoundScoresFromStanding({
      name: 'Seeded Bonus Player',
      wins: 0,
      draws: 0,
      losses: 0,
      total_points: 2,
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].points, 2);
  });
});

describe('Season normalization & metadata merging helpers', () => {
  it('normalizes season statuses (English & Vietnamese aliases) and optional ISO dates safely', () => {
    assert.equal(normalizeImportSeasonStatus('active'), 'active');
    assert.equal(normalizeImportSeasonStatus('Đang diễn ra'), 'active');
    assert.equal(normalizeImportSeasonStatus('live'), 'active');
    assert.equal(normalizeImportSeasonStatus('ended'), 'ended');
    assert.equal(normalizeImportSeasonStatus('Đã kết thúc'), 'ended');
    assert.equal(normalizeImportSeasonStatus('completed'), 'ended');
    assert.equal(normalizeImportSeasonStatus('upcoming'), 'upcoming');
    assert.equal(normalizeImportSeasonStatus('Sắp diễn ra'), 'upcoming');
    assert.equal(normalizeImportSeasonStatus(''), 'upcoming');
    assert.equal(normalizeImportSeasonStatus(null), 'upcoming');

    assert.equal(
      parseOptionalIsoDate('2027-01-01T00:00:00.000Z'),
      '2027-01-01T00:00:00.000Z'
    );
    assert.equal(parseOptionalIsoDate('  '), null);
    assert.equal(parseOptionalIsoDate('not-a-date'), null);
    assert.equal(parseOptionalIsoDate(null), null);

    assert.equal(slugifySeasonName('Quý 1 - 2027 (Đặc biệt)'), 'quy-1-2027-dac-biet');
    assert.equal(slugifySeasonName('Đấu Trường Mahado'), 'dau-truong-mahado');
    assert.equal(slugifySeasonName('---'), 'season');
  });

  it('extracts and order-independently merges season metadata across seasons[] and items[]', () => {
    const legacyHint = extractSeasonMetaFromScheduleItem({
      name: 'Legacy Tour',
      start_date: '2027-01-10T07:30:00.000Z',
      season: 'Mùa 2025',
    });
    assert.deepEqual(legacyHint, {
      documentId: null,
      name: 'Mùa 2025',
      slug: null,
      start_date: null,
      end_date: null,
      status: null,
      description: null,
    });

    const registry = mergeScheduleSeasonMetadata(
      [
        {
          name: 'Quý 2 - 2027',
          slug: 'quy-2-2027',
          description: 'Từ seasons[]',
        },
      ],
      [
        {
          name: 'Giải 1',
          start_date: '2027-04-05T12:00:00.000Z',
          season: 'quý 2 - 2027',
        },
        {
          name: 'Giải 2',
          start_date: '2027-04-12T12:00:00.000Z',
          season: 'Quý 2 - 2027',
          season_slug: 'quy-2-2027',
          season_start_date: '2027-04-01T00:00:00.000Z',
          season_end_date: '2027-06-30T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Bị bỏ qua vì seasons[] ưu tiên',
        },
      ]
    );

    assert.equal(registry.entries.length, 1);
    assert.equal(registry.entries[0].slug, 'quy-2-2027');
    assert.equal(registry.entries[0].start_date, '2027-04-01T00:00:00.000Z');
    assert.equal(registry.entries[0].end_date, '2027-06-30T23:59:00.000Z');
    assert.equal(registry.entries[0].status, 'active');
    assert.equal(registry.entries[0].description, 'Từ seasons[]');

    // Sparse row 1 resolves to the merged metadata
    const resolvedFromSparse = registry.resolveMetaForHint(
      extractSeasonMetaFromScheduleItem({
        name: 'Giải 1',
        start_date: '2027-04-05T12:00:00.000Z',
        season: 'quý 2 - 2027',
      })
    );
    assert.equal(resolvedFromSparse?.start_date, '2027-04-01T00:00:00.000Z');
    assert.equal(resolvedFromSparse?.status, 'active');
  });

  it('findMatchingSeason prioritizes documentId > slug > case-insensitive trimmed name', () => {
    const list = [
      { documentId: 's1', slug: 'spring-2027', name: 'Spring 2027' },
      { documentId: 's2', slug: 'summer-2027', name: 'Summer 2027' },
    ];
    assert.equal(
      findMatchingSeason(list, { documentId: 's2', slug: 'spring-2027', name: 'Spring 2027' })
        ?.documentId,
      's2'
    );
    assert.equal(
      findMatchingSeason(list, { slug: 'SPRING-2027', name: 'Summer 2027' })?.documentId,
      's1'
    );
    assert.equal(findMatchingSeason(list, { name: '  summer 2027 ' })?.documentId, 's2');
    assert.equal(findMatchingSeason(list, { name: 'Missing' }), null);
  });
});

describe('ensureImportedSeasons & importSchedule controller', () => {
  it('auto-creates seasons with full metadata in empty DB (CSV flat items & JSON seasons[] + items[])', async () => {
    // 1) CSV-style flat items in empty DB
    const mockCsv = createMockStrapi();
    const { res: resCsv } = await runImportSchedule(mockCsv.strapi, {
      items: [
        {
          name: 'Edison Open #1',
          start_date: '2027-01-10T07:30:00.000Z',
          tier: 'weekly',
          format: 'edison',
          status: 'upcoming',
          total_rounds: 4,
          season: 'Quý 1 - 2027',
          season_slug: 'quy-1-2027',
          season_start_date: '2027-01-01T00:00:00.000Z',
          season_end_date: '2027-03-31T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Mùa giải đầu năm 2027',
        },
      ],
    });
    assert.equal(resCsv.created, 1);
    assert.equal(resCsv.seasonsCreated, 1);
    assert.equal(resCsv.errors.length, 0);
    assert.equal(mockCsv.seasons.length, 1);
    assert.deepEqual(
      {
        name: mockCsv.seasons[0].name,
        slug: mockCsv.seasons[0].slug,
        start_date: mockCsv.seasons[0].start_date,
        end_date: mockCsv.seasons[0].end_date,
        status: mockCsv.seasons[0].status,
        description: mockCsv.seasons[0].description,
      },
      {
        name: 'Quý 1 - 2027',
        slug: 'quy-1-2027',
        start_date: '2027-01-01T00:00:00.000Z',
        end_date: '2027-03-31T23:59:00.000Z',
        status: 'active',
        description: 'Mùa giải đầu năm 2027',
      }
    );
    assert.equal(mockCsv.tournaments[0].season, mockCsv.seasons[0].documentId);

    // 2) JSON-style seasons[] (including an empty season with 0 tournaments) + items[]
    const mockJson = createMockStrapi();
    const { res: resJson } = await runImportSchedule(mockJson.strapi, {
      seasons: [
        {
          name: 'Mùa Xuân 2027',
          slug: 'mua-xuan-2027',
          start_date: '2027-02-01T00:00:00.000Z',
          end_date: '2027-04-30T23:59:00.000Z',
          status: 'active',
          description: 'Mùa xuân có giải',
        },
        {
          name: 'Mùa Hè 2027',
          slug: 'mua-he-2027',
          start_date: '2027-05-01T00:00:00.000Z',
          end_date: '2027-07-31T23:59:00.000Z',
          status: 'upcoming',
          description: 'Mùa chưa có giải đấu',
        },
      ],
      items: [
        {
          name: 'Spring Kickoff',
          start_date: '2027-02-15T12:00:00.000Z',
          season: 'Mùa Xuân 2027',
          season_slug: 'mua-xuan-2027',
        },
      ],
    });
    assert.equal(resJson.created, 1);
    assert.equal(resJson.seasonsCreated, 2);
    assert.equal(resJson.createdSeasons.length, 2);
    assert.equal(mockJson.seasons.length, 2);
    const springSeason = mockJson.seasons.find((s) => s.slug === 'mua-xuan-2027');
    assert.ok(springSeason);
    assert.equal(mockJson.tournaments[0].season, springSeason.documentId);
  });

  it('auto-creates legacy name-only CSV/JSON seasons with safe defaults in empty DB', async () => {
    const mock = createMockStrapi();
    const { res } = await runImportSchedule(mock.strapi, {
      items: [
        {
          name: 'Legacy Cup #1',
          start_date: '2025-11-20T12:30:00.000Z',
          season: 'Mùa Cũ 2025',
        },
        {
          name: 'Legacy Cup #2',
          start_date: '2025-11-27T12:30:00.000Z',
          season: 'mùa cũ 2025',
        },
      ],
    });
    assert.equal(res.created, 2);
    assert.equal(res.seasonsCreated, 1);
    assert.equal(res.errors.length, 0);
    assert.equal(mock.seasons.length, 1);
    assert.deepEqual(
      {
        name: mock.seasons[0].name,
        slug: mock.seasons[0].slug,
        status: mock.seasons[0].status,
        start_date: mock.seasons[0].start_date,
        end_date: mock.seasons[0].end_date,
        description: mock.seasons[0].description,
      },
      {
        name: 'Mùa Cũ 2025',
        slug: 'mua-cu-2025',
        status: 'upcoming',
        start_date: null,
        end_date: null,
        description: null,
      }
    );
    assert.equal(mock.tournaments[0].season, mock.seasons[0].documentId);
    assert.equal(mock.tournaments[1].season, mock.seasons[0].documentId);
  });

  it('enforces single-active-season invariant across DB and multi-season batches', async () => {
    // 1) DB already has active season -> imported active downgraded to upcoming
    const mockWithActive = createMockStrapi({
      seasons: [
        { documentId: 's-existing-active', name: 'Current Active', slug: 'current-active', status: 'active' },
      ],
    });
    const res1 = await ensureImportedSeasons(mockWithActive.strapi, {
      seasons: [{ name: 'Imported Active', slug: 'imported-active', status: 'active' }],
    });
    assert.equal(res1.seasonsCreated, 1);
    assert.equal(res1.createdSeasons[0].status, 'upcoming');
    assert.equal(
      mockWithActive.seasons.filter((s) => s.status === 'active').length,
      1
    );

    // 2) Empty DB importing two active seasons -> only first stays active
    const mockEmpty = createMockStrapi();
    const res2 = await ensureImportedSeasons(mockEmpty.strapi, {
      seasons: [
        { name: 'Season Alpha', status: 'active' },
        { name: 'Season Beta', status: 'active' },
      ],
    });
    assert.equal(res2.seasonsCreated, 2);
    assert.equal(res2.createdSeasons[0].status, 'active');
    assert.equal(res2.createdSeasons[1].status, 'upcoming');
    assert.equal(mockEmpty.seasons.filter((s) => s.status === 'active').length, 1);
  });

  it('deduplicates batch seasons order-independently (sparse row 1 + rich row 2)', async () => {
    const mock = createMockStrapi();
    const { res } = await runImportSchedule(mock.strapi, {
      items: [
        {
          name: 'Week 1',
          start_date: '2027-07-04T12:00:00.000Z',
          season: 'Quý 3',
        },
        {
          name: 'Week 2',
          start_date: '2027-07-11T12:00:00.000Z',
          season: 'quý 3',
          season_slug: 'quy-3-special',
          season_start_date: '2027-07-01T00:00:00.000Z',
          season_end_date: '2027-09-30T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Merged from row 2',
        },
      ],
    });
    assert.equal(res.created, 2);
    assert.equal(res.seasonsCreated, 1);
    assert.equal(mock.seasons.length, 1);
    assert.equal(mock.seasons[0].slug, 'quy-3-special');
    assert.equal(mock.seasons[0].status, 'active');
    assert.equal(mock.seasons[0].description, 'Merged from row 2');
    assert.equal(mock.tournaments[0].season, mock.seasons[0].documentId);
    assert.equal(mock.tournaments[1].season, mock.seasons[0].documentId);
  });

  it('disambiguates slug collisions (-2, -3) against existing DB usedSlugs when auto-generating slug from name', async () => {
    const mock = createMockStrapi({
      seasons: [
        { name: 'Mùa Xuân Cũ 1', slug: 'spring-2027' },
        { name: 'Mùa Xuân Cũ 2', slug: 'spring-2027-2' },
      ],
    });

    const res = await ensureImportedSeasons(mock.strapi, {
      seasons: [
        { name: 'Spring 2027' },
        { name: 'Spring-2027!' },
      ],
    });

    assert.equal(res.seasonsCreated, 2);
    assert.equal(res.createdSeasons[0].slug, 'spring-2027-3');
    assert.equal(res.createdSeasons[1].slug, 'spring-2027-4');
  });

  it('rejects short season names (< 2 chars) without calling create or falling back to defaultSeasonDocId', async () => {
    const mock = createMockStrapi({
      seasons: [
        { documentId: 's-default', name: 'Active Default', slug: 'active-default', status: 'active' },
      ],
    });
    const { res } = await runImportSchedule(mock.strapi, {
      items: [
        {
          name: 'Valid Tournament Bad Season',
          start_date: '2027-01-10T12:00:00.000Z',
          season: 'A',
        },
        {
          name: 'Valid Tournament No Season',
          start_date: '2027-01-17T12:00:00.000Z',
        },
      ],
    });
    assert.equal(mock.calls.seasonCreate.length, 0);
    assert.equal(res.seasonsCreated, 0);
    assert.equal(res.created, 1);
    assert.equal(res.errors.length, 1);
    assert.match(res.errors[0], /ít nhất 2 ký tự/);
    // Only the item with no season fell back to active default; the short-season item was rejected
    assert.equal(mock.tournaments.length, 1);
    assert.equal(mock.tournaments[0].name, 'Valid Tournament No Season');
    assert.equal(mock.tournaments[0].season, 's-default');
  });

  it('ignores both body.seasons[] and item.season* when overrideSeason is true with valid seasonId', async () => {
    const mock = createMockStrapi({
      seasons: [
        { documentId: 's-target', name: 'Target Season', slug: 'target-season', status: 'upcoming' },
      ],
    });
    const { res } = await runImportSchedule(mock.strapi, {
      seasonId: 's-target',
      overrideSeason: true,
      seasons: [
        { name: 'Should Be Ignored', slug: 'ignored', status: 'active' },
        { name: 'X' }, // Even invalid short season in file must be ignored when overridden
      ],
      items: [
        {
          name: 'Overridden Event 1',
          start_date: '2027-02-10T12:00:00.000Z',
          season: 'File Season',
          season_slug: 'file-season',
          season_status: 'active',
        },
        {
          name: 'Overridden Event 2',
          start_date: '2027-02-17T12:00:00.000Z',
          season: 'Z',
        },
      ],
    });
    assert.equal(res.created, 2);
    assert.equal(res.seasonsCreated, 0);
    assert.equal(res.errors.length, 0);
    assert.equal(mock.calls.seasonCreate.length, 0);
    assert.equal(mock.calls.seasonUpdate.length, 0);
    assert.equal(mock.tournaments[0].season, 's-target');
    assert.equal(mock.tournaments[1].season, 's-target');
  });

  it('preserves existing season name & status and non-destructively backfills missing fields only on duplicateMode=update', async () => {
    const mockSkip = createMockStrapi({
      seasons: [
        {
          documentId: 's-exist',
          name: 'Mùa Đã Có',
          slug: 'mua-da-co',
          status: 'ended',
          start_date: '2026-01-01T00:00:00.000Z',
          end_date: null,
          description: null,
        },
      ],
    });
    const resSkip = await ensureImportedSeasons(mockSkip.strapi, {
      duplicateMode: 'skip',
      seasons: [
        {
          name: 'MÙA ĐÃ CÓ',
          slug: 'mua-da-co',
          status: 'active',
          start_date: '2026-02-01T00:00:00.000Z',
          end_date: '2026-03-31T23:59:00.000Z',
          description: 'New desc',
        },
      ],
    });
    assert.equal(resSkip.seasonsCreated, 0);
    assert.equal(resSkip.seasonsUpdated, 0);
    assert.equal(mockSkip.calls.seasonUpdate.length, 0);
    assert.equal(mockSkip.seasons[0].end_date, null);

    const mockUpdate = createMockStrapi({
      seasons: [
        {
          documentId: 's-exist',
          name: 'Mùa Đã Có',
          slug: 'mua-da-co',
          status: 'ended',
          start_date: '2026-01-01T00:00:00.000Z',
          end_date: null,
          description: null,
        },
      ],
    });
    const resUpdate = await ensureImportedSeasons(mockUpdate.strapi, {
      duplicateMode: 'update',
      seasons: [
        {
          name: 'Renamed Attempt',
          slug: 'mua-da-co',
          status: 'active',
          start_date: '2026-02-01T00:00:00.000Z',
          end_date: '2026-03-31T23:59:00.000Z',
          description: 'Backfilled desc',
        },
      ],
    });
    assert.equal(resUpdate.seasonsCreated, 0);
    assert.equal(resUpdate.seasonsUpdated, 1);
    assert.equal(mockUpdate.calls.seasonUpdate.length, 1);
    assert.equal(mockUpdate.seasons[0].name, 'Mùa Đã Có');
    assert.equal(mockUpdate.seasons[0].status, 'ended');
    assert.equal(mockUpdate.seasons[0].start_date, '2026-01-01T00:00:00.000Z');
    assert.equal(mockUpdate.seasons[0].end_date, '2026-03-31T23:59:00.000Z');
    assert.equal(mockUpdate.seasons[0].description, 'Backfilled desc');
  });

  it('paginates > 200 seasons and > 200 tournaments cleanly without duplicate creation', async () => {
    const seedSeasons = Array.from({ length: 245 }, (_, idx) => ({
      id: idx + 1,
      documentId: `s-doc-${idx + 1}`,
      name: `Season ${idx + 1}`,
      slug: `season-${idx + 1}`,
      status: idx === 0 ? 'active' : 'ended',
    }));
    const seedTours = Array.from({ length: 215 }, (_, idx) => ({
      id: idx + 1,
      documentId: `t-doc-${idx + 1}`,
      name: `Tour ${idx + 1}`,
      start_date: '2026-06-01T12:00:00.000Z',
      season: `s-doc-${(idx % 245) + 1}`,
    }));

    const mock = createMockStrapi({ seasons: seedSeasons, tournaments: seedTours });
    const loadedSeasons = await loadAllSeasons(mock.strapi);
    const loadedTours = await loadAllTournaments(mock.strapi);
    assert.equal(loadedSeasons.length, 245);
    assert.equal(loadedTours.length, 215);
    assert.equal(mock.calls.seasonFindMany.length, 2);
    assert.deepEqual(
      mock.calls.seasonFindMany.map((c) => ({ start: c.start, limit: c.limit })),
      [
        { start: 0, limit: 200 },
        { start: 200, limit: 200 },
      ]
    );

    const { res } = await runImportSchedule(mock.strapi, {
      duplicateMode: 'skip',
      items: [
        {
          name: 'Tour 215', // Exists on page 2 of tournaments
          start_date: '2026-06-01T12:00:00.000Z',
          season: 'Season 245', // Exists on page 2 of seasons
          season_slug: 'season-245',
        },
        {
          name: 'New Tour On Page 2 Season',
          start_date: '2026-06-08T12:00:00.000Z',
          season: 'Season 245',
          season_slug: 'season-245',
        },
      ],
    });
    assert.equal(res.seasonsCreated, 0);
    assert.equal(res.skipped, 1);
    assert.equal(res.created, 1);
    const createdTour = mock.tournaments.find((t) => t.name === 'New Tour On Page 2 Season');
    assert.equal(createdTour?.season, 's-doc-245');
  });

  it('controller rejects 400 when both items and seasons are empty, and accepts seasons-only payload', async () => {
    const mock = createMockStrapi();

    const { ctx: emptyCtx } = await runImportSchedule(mock.strapi, { items: [], seasons: [] });
    assert.equal(emptyCtx.status, 400);

    const { ctx: seasonsOnlyCtx, res } = await runImportSchedule(mock.strapi, {
      seasons: [
        {
          name: 'Empty Season Only',
          slug: 'empty-season-only',
          status: 'upcoming',
          description: 'No tournaments yet',
        },
      ],
      items: [],
    });
    assert.equal(seasonsOnlyCtx.status, 200);
    assert.equal(res.created, 0);
    assert.equal(res.seasonsCreated, 1);
    assert.equal(mock.seasons.length, 1);
    assert.equal(mock.seasons[0].slug, 'empty-season-only');
  });

  it('E2E payload compatibility: parsed ScheduleImportModal payload from JSON/CSV export imports cleanly into empty DB', async () => {
    // 1) Payload shape produced by ScheduleImportModal from exportScheduleToJson + parseScheduleImportContent
    const mockJsonDb = createMockStrapi();
    const { res: jsonImportRes } = await runImportSchedule(mockJsonDb.strapi, {
      seasonId: null,
      overrideSeason: false,
      duplicateMode: 'skip',
      seasons: [
        {
          name: 'Quý 1 - 2027',
          slug: 'quy-1-2027',
          start_date: '2027-01-01T00:00:00.000Z',
          end_date: '2027-03-31T23:59:00.000Z',
          status: 'active',
          description: 'Mùa giải Q1',
        },
        {
          name: 'Quý 2 - 2027 (Chưa có giải)',
          slug: 'quy-2-2027',
          start_date: '2027-04-01T00:00:00.000Z',
          end_date: '2027-06-30T23:59:00.000Z',
          status: 'upcoming',
          description: 'Mùa giải Q2 trống',
        },
      ],
      items: [
        {
          name: 'Edison Q1 Kickoff',
          start_date: '2027-01-10T07:30:00.000Z',
          tier: 'weekly',
          format: 'edison',
          status: 'upcoming',
          total_rounds: 4,
          challonge_url: 'https://challonge.com/edison_q1',
          challonge_slug: 'edison_q1',
          season: 'Quý 1 - 2027',
          season_slug: 'quy-1-2027',
          season_start_date: '2027-01-01T00:00:00.000Z',
          season_end_date: '2027-03-31T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Mùa giải Q1',
          season_meta: {
            name: 'Quý 1 - 2027',
            slug: 'quy-1-2027',
            start_date: '2027-01-01T00:00:00.000Z',
            end_date: '2027-03-31T23:59:00.000Z',
            status: 'active',
            description: 'Mùa giải Q1',
          },
        },
      ],
    });
    assert.equal(jsonImportRes.seasonsCreated, 2);
    assert.equal(jsonImportRes.created, 1);
    assert.equal(jsonImportRes.errors.length, 0);
    assert.equal(mockJsonDb.seasons[0].status, 'active');
    assert.equal(mockJsonDb.seasons[1].slug, 'quy-2-2027');
    assert.equal(mockJsonDb.tournaments[0].season, mockJsonDb.seasons[0].documentId);

    // 2) Payload shape produced from 14-column CSV export + parseScheduleImportContent
    const mockCsvDb = createMockStrapi();
    const { res: csvImportRes } = await runImportSchedule(mockCsvDb.strapi, {
      seasonId: null,
      overrideSeason: false,
      duplicateMode: 'skip',
      seasons: [
        {
          name: 'Quý 1 - 2027',
          slug: 'quy-1-2027',
          start_date: '2027-01-01T00:00:00.000Z',
          end_date: '2027-03-31T23:59:00.000Z',
          status: 'active',
          description: 'Mùa giải Q1',
        },
      ],
      items: [
        {
          name: 'Edison Q1 Kickoff',
          start_date: '2027-01-10T07:30:00.000Z',
          tier: 'weekly',
          format: 'edison',
          status: 'upcoming',
          total_rounds: 4,
          challonge_url: 'https://challonge.com/edison_q1',
          challonge_slug: 'edison_q1',
          season: 'Quý 1 - 2027',
          season_slug: 'quy-1-2027',
          season_start_date: '2027-01-01T00:00:00.000Z',
          season_end_date: '2027-03-31T23:59:00.000Z',
          season_status: 'active',
          season_description: 'Mùa giải Q1',
          season_meta: {
            name: 'Quý 1 - 2027',
            slug: 'quy-1-2027',
            start_date: '2027-01-01T00:00:00.000Z',
            end_date: '2027-03-31T23:59:00.000Z',
            status: 'active',
            description: 'Mùa giải Q1',
          },
        },
      ],
    });
    assert.equal(csvImportRes.seasonsCreated, 1);
    assert.equal(csvImportRes.created, 1);
    assert.equal(csvImportRes.errors.length, 0);
    assert.equal(mockCsvDb.seasons[0].slug, 'quy-1-2027');
    assert.equal(mockCsvDb.seasons[0].start_date, '2027-01-01T00:00:00.000Z');
    assert.equal(mockCsvDb.seasons[0].end_date, '2027-03-31T23:59:00.000Z');
    assert.equal(mockCsvDb.seasons[0].status, 'active');
    assert.equal(mockCsvDb.seasons[0].description, 'Mùa giải Q1');
    assert.equal(mockCsvDb.tournaments[0].season, mockCsvDb.seasons[0].documentId);
  });

  it('F-INTRA-BATCH-AUTO-SLUG-STEAL: reserves explicit slugs so earlier auto-slugs never steal them', async () => {
    const mock = createMockStrapi();
    const { res } = await runImportSchedule(mock.strapi, {
      seasons: [
        { name: 'Season Alpha', slug: null },
        { name: 'Season Beta', slug: 'season-alpha' },
        { name: 'Season Alpha!', slug: null },
      ],
      items: [
        { name: 'T1', start_date: '2027-01-10T12:00:00.000Z', season: 'Season Alpha' },
        { name: 'T2', start_date: '2027-01-17T12:00:00.000Z', season: 'Season Beta' },
        { name: 'T3', start_date: '2027-01-24T12:00:00.000Z', season: 'Season Alpha!' },
      ],
    });

    assert.equal(res.seasonsCreated, 3);
    assert.equal(res.created, 3);
    assert.equal(res.errors.length, 0);

    const alpha = mock.seasons.find((s) => s.name === 'Season Alpha');
    const beta = mock.seasons.find((s) => s.name === 'Season Beta');
    const alphaBang = mock.seasons.find((s) => s.name === 'Season Alpha!');
    assert.ok(alpha && beta && alphaBang);

    assert.equal(beta.slug, 'season-alpha');
    assert.equal(alpha.slug, 'season-alpha-2');
    assert.equal(alphaBang.slug, 'season-alpha-3');
    assert.equal(new Set([alpha.slug, beta.slug, alphaBang.slug]).size, 3);

    const t2 = mock.tournaments.find((t) => t.name === 'T2');
    assert.equal(t2?.season, beta.documentId);
  });

  it('F-OVERRIDE-MISSING-ID: returns 400 and creates 0 seasons/tournaments when overrideSeason=true references missing seasonId', async () => {
    const mock = createMockStrapi({
      seasons: [{ documentId: 's-other', name: 'Other', slug: 'other', status: 'active' }],
    });

    const ensureRes = await ensureImportedSeasons(mock.strapi, {
      explicitSeasonId: 'non-existent-season-id',
      overrideSeason: true,
      seasons: [{ name: 'Should Not Create', slug: 'should-not-create', status: 'active' }],
      items: [{ name: 'T1', start_date: '2027-01-10T12:00:00.000Z', season: 'Should Not Create' }],
    });
    assert.equal(ensureRes.overrideSeasonMissing, true);
    assert.equal(ensureRes.seasonsCreated, 0);
    assert.equal(mock.calls.seasonCreate.length, 0);

    const { ctx } = await runImportSchedule(mock.strapi, {
      seasonId: 'non-existent-season-id',
      overrideSeason: true,
      seasons: [{ name: 'Should Not Create', slug: 'should-not-create', status: 'active' }],
      items: [{ name: 'T1', start_date: '2027-01-10T12:00:00.000Z', season: 'Should Not Create' }],
    });
    assert.equal(ctx.status, 400);
    assert.match(ctx.body.error.message, /không tồn tại hoặc đã bị xóa/);
    assert.equal(mock.seasons.length, 1);
    assert.equal(mock.tournaments.length, 0);
  });

  it('F-PG-CONSTRAINTS-500: enforces ISO/year/length/int bounds and catches Strapi DB errors cleanly without 500', async () => {
    // 1) Strict ISO date bounds
    assert.equal(parseOptionalIsoDate('0000-01-01T00:00:00.000Z'), null);
    assert.equal(parseOptionalIsoDate('12345'), null);
    assert.equal(parseOptionalIsoDate('2027-02-30'), null);
    assert.equal(parseOptionalIsoDate(12345 as any), null);

    // 2) Tournament length & total_rounds clamping
    const longTourName = 'T'.repeat(256);
    assert.equal(
      sanitizeImportedScheduleItem({
        name: longTourName,
        start_date: '2027-01-10T12:00:00.000Z',
      }).valid,
      false
    );
    const longUrl = `https://challonge.com/${'a'.repeat(240)}`;
    assert.equal(
      sanitizeImportedScheduleItem({
        name: 'Valid Name',
        start_date: '2027-01-10T12:00:00.000Z',
        challonge_url: longUrl,
      }).valid,
      false
    );
    const clamped = sanitizeImportedScheduleItem({
      name: 'Valid Clamped Rounds',
      start_date: '2027-01-10T12:00:00.000Z',
      total_rounds: 999999999999,
    });
    assert.equal(clamped.valid, true);
    assert.equal(clamped.data?.total_rounds, 2147483647);

    // 3) Season name > 255 chars & Strapi create error caught cleanly into errors[]
    const mock = createMockStrapi();
    const origDocuments = mock.strapi.documents.bind(mock.strapi);
    mock.strapi.documents = (uid: string) => {
      const api = origDocuments(uid);
      if (uid === 'api::season.season') {
        const origCreate = api.create;
        return {
          ...api,
          async create(args: any) {
            if (args?.data?.name === 'DB Boom Season') {
              throw new Error('duplicate key value violates unique constraint');
            }
            return origCreate(args);
          },
        };
      }
      return api;
    };

    const longSeasonName = 'S'.repeat(256);
    const { res } = await runImportSchedule(mock.strapi, {
      seasons: [
        { name: longSeasonName },
        { name: 'DB Boom Season' },
        { name: 'Healthy Season', slug: 'healthy-season' },
      ],
      items: [
        { name: 'T Long Tour', start_date: '2027-01-10T12:00:00.000Z', season: longSeasonName },
        { name: 'T Boom', start_date: '2027-01-11T12:00:00.000Z', season: 'DB Boom Season' },
        {
          name: 'T Healthy',
          start_date: '2027-01-12T12:00:00.000Z',
          season: 'Healthy Season',
          total_rounds: 999999999999,
        },
      ],
    });

    assert.equal(res.seasonsCreated, 1);
    assert.equal(res.created, 1);
    assert.equal(mock.seasons.length, 1);
    assert.equal(mock.seasons[0].slug, 'healthy-season');
    assert.equal(mock.tournaments[0].total_rounds, 2147483647);
    assert.ok(res.errors.some((e: string) => e.includes('255')));
    assert.ok(res.errors.some((e: string) => e.includes('DB Boom Season')));
  });

  it('F-BATCH-CHALLONGE-INDEX: updates in-memory challonge_slug index after duplicateMode=update so later rows match same record', async () => {
    const mock = createMockStrapi({
      seasons: [{ documentId: 's1', name: 'Season 1', slug: 'season-1', status: 'active' }],
      tournaments: [
        {
          documentId: 't-existing',
          name: 'Weekly Cup #1',
          start_date: '2027-01-10T12:00:00.000Z',
          challonge_slug: null,
          challonge_url: null,
          season: 's1',
        },
      ],
    });

    const { res } = await runImportSchedule(mock.strapi, {
      duplicateMode: 'update',
      items: [
        {
          name: 'Weekly Cup #1',
          start_date: '2027-01-10T12:00:00.000Z',
          challonge_url: 'https://challonge.com/weekly_01_sync',
          total_rounds: 4,
          season: 'Season 1',
        },
        {
          name: 'Weekly Cup #1 Renamed',
          start_date: '2027-01-10T12:00:00.000Z',
          challonge_slug: 'weekly_01_sync',
          total_rounds: 5,
          season: 'Season 1',
        },
      ],
    });

    assert.equal(res.created, 0);
    assert.equal(res.updated, 2);
    assert.equal(mock.tournaments.length, 1);
    assert.equal(mock.tournaments[0].name, 'Weekly Cup #1 Renamed');
    assert.equal(mock.tournaments[0].challonge_slug, 'weekly_01_sync');
    assert.equal(mock.tournaments[0].total_rounds, 5);
  });
});
