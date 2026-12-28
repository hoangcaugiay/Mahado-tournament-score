import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  loadAllPlayers,
  syncParsedChallongeIntoTournament,
} from '../src/utils/challonge-sync';
import type { ParsedChallongeTournament } from '../src/utils/challonge';

interface MockPlayer {
  id: number;
  documentId: string;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
}

interface MockRoundScore {
  id: number;
  documentId: string;
  tournament: string;
  player: { documentId: string };
  round_number: number;
  points: number;
  result: string;
  opponent_name: string | null;
  note: string | null;
}

interface MockTournament {
  id: number;
  documentId: string;
  name: string;
  challonge_slug?: string | null;
  challonge_url?: string | null;
  total_rounds?: number;
  status?: string;
  start_date?: string | null;
}

function createMockStrapi(seed?: {
  players?: Array<Partial<MockPlayer> & { name: string }>;
  roundScores?: Array<Partial<MockRoundScore> & { tournament: string; playerDocId: string; round_number: number }>;
  tournament?: Partial<MockTournament>;
}) {
  let nextPlayerId = 1;
  const players: MockPlayer[] = (seed?.players ?? []).map((p) => {
    const id = p.id ?? nextPlayerId++;
    if (id >= nextPlayerId) nextPlayerId = id + 1;
    return {
      id,
      documentId: p.documentId ?? `player-doc-${id}`,
      name: p.name,
      nickname: p.nickname ?? null,
      challonge_username: p.challonge_username ?? null,
    };
  });

  let nextScoreId = 1;
  const roundScores: MockRoundScore[] = (seed?.roundScores ?? []).map((s) => {
    const id = s.id ?? nextScoreId++;
    if (id >= nextScoreId) nextScoreId = id + 1;
    return {
      id,
      documentId: s.documentId ?? `score-doc-${id}`,
      tournament: s.tournament,
      player: { documentId: s.playerDocId },
      round_number: s.round_number,
      points: s.points ?? 0,
      result: s.result ?? 'loss',
      opponent_name: s.opponent_name ?? null,
      note: s.note ?? null,
    };
  });

  const tournament: MockTournament = {
    id: 1,
    documentId: seed?.tournament?.documentId ?? 'tour-doc-1',
    name: seed?.tournament?.name ?? 'test-slug',
    challonge_slug: seed?.tournament?.challonge_slug ?? null,
    challonge_url: seed?.tournament?.challonge_url ?? null,
    total_rounds: seed?.tournament?.total_rounds ?? 0,
    status: seed?.tournament?.status ?? 'upcoming',
    start_date: seed?.tournament?.start_date ?? null,
  };

  const playerFindManyCalls: Array<{ start?: number; limit?: number; sort?: string[] }> = [];
  const playerCreateCalls: Array<Record<string, any>> = [];
  const playerUpdateCalls: Array<{ documentId: string; data: Record<string, any> }> = [];
  const scoreCreateCalls: Array<Record<string, any>> = [];
  const scoreUpdateCalls: Array<{ documentId: string; data: Record<string, any> }> = [];
  const tournamentUpdateCalls: Array<{ documentId: string; data: Record<string, any> }> = [];

  const strapi = {
    documents(uid: string) {
      if (uid === 'api::player.player') {
        return {
          async findMany(params: { start?: number; limit?: number; sort?: string[] } = {}) {
            playerFindManyCalls.push({
              start: params.start,
              limit: params.limit,
              sort: params.sort,
            });
            let list = [...players];
            if (Array.isArray(params.sort) && params.sort.includes('id:asc')) {
              list.sort((a, b) => a.id - b.id);
            }
            const start = params.start ?? 0;
            const end = params.limit !== undefined ? start + params.limit : list.length;
            return list.slice(start, end).map((p) => ({ ...p }));
          },
          async create({ data }: { data: Record<string, any> }) {
            playerCreateCalls.push({ ...data });
            const id = nextPlayerId++;
            const created: MockPlayer = {
              id,
              documentId: `player-doc-${id}`,
              name: data.name,
              nickname: data.nickname ?? null,
              challonge_username: data.challonge_username ?? null,
            };
            players.push(created);
            return { ...created };
          },
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            playerUpdateCalls.push({ documentId, data: { ...data } });
            const target = players.find((p) => p.documentId === documentId);
            if (!target) throw new Error(`Player not found: ${documentId}`);
            Object.assign(target, data);
            return { ...target };
          },
        };
      }

      if (uid === 'api::round-score.round-score') {
        return {
          async findMany(params: { filters?: any; limit?: number } = {}) {
            const tourDocId = params.filters?.tournament?.documentId;
            let list = roundScores.filter((s) => !tourDocId || s.tournament === tourDocId);
            if (params.limit !== undefined) {
              list = list.slice(0, params.limit);
            }
            return list.map((s) => ({ ...s, player: { ...s.player } }));
          },
          async create({ data }: { data: Record<string, any> }) {
            scoreCreateCalls.push({ ...data });
            const id = nextScoreId++;
            const created: MockRoundScore = {
              id,
              documentId: `score-doc-${id}`,
              tournament: data.tournament,
              player: { documentId: data.player },
              round_number: data.round_number,
              points: data.points,
              result: data.result,
              opponent_name: data.opponent_name ?? null,
              note: data.note ?? null,
            };
            roundScores.push(created);
            return { ...created };
          },
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            scoreUpdateCalls.push({ documentId, data: { ...data } });
            const target = roundScores.find((s) => s.documentId === documentId);
            if (!target) throw new Error(`Score not found: ${documentId}`);
            Object.assign(target, data);
            return { ...target };
          },
        };
      }

      if (uid === 'api::tournament.tournament') {
        return {
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            tournamentUpdateCalls.push({ documentId, data: { ...data } });
            Object.assign(tournament, data);
            return { ...tournament };
          },
        };
      }

      throw new Error(`Unexpected uid: ${uid}`);
    },
  };

  return {
    strapi,
    players,
    roundScores,
    tournament,
    playerFindManyCalls,
    playerCreateCalls,
    playerUpdateCalls,
    scoreCreateCalls,
    scoreUpdateCalls,
    tournamentUpdateCalls,
  };
}

function makeParsed(
  participants: ParsedChallongeTournament['participants'],
  entries: ParsedChallongeTournament['entries'] = [],
  totalRounds = 1
): ParsedChallongeTournament {
  return {
    tournamentName: 'Weekly Mahado #1',
    tournamentStatus: 'completed',
    tournamentStartDate: '2026-12-01T10:00:00.000Z',
    participants,
    entries,
    totalRounds,
  };
}

describe('loadAllPlayers pagination & guards', () => {
  it('paginates across >1000 players and matches a player on the last page without duplicate creation', async () => {
    const seedPlayers = Array.from({ length: 1050 }, (_, idx) => ({
      id: idx + 1,
      documentId: `doc-${idx + 1}`,
      name: `Player ${idx + 1}`,
      challonge_username: idx === 1049 ? 'last_page_user' : null,
    }));

    const ctx = createMockStrapi({ players: seedPlayers });
    const parsed = makeParsed(
      [{ id: 10, display_name: 'Player 1050', username: 'last_page_user' }],
      [
        {
          participant: { id: 10, display_name: 'Player 1050', username: 'last_page_user' },
          round_number: 1,
          result: 'win',
          points: 1,
          opponent_name: 'BYE',
          note: null,
        },
      ]
    );

    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      parsed,
      'test-slug'
    );

    assert.equal(ctx.playerFindManyCalls.length, 6);
    assert.deepEqual(
      ctx.playerFindManyCalls.map((c) => ({ start: c.start, limit: c.limit, sort: c.sort })),
      [
        { start: 0, limit: 200, sort: ['id:asc'] },
        { start: 200, limit: 200, sort: ['id:asc'] },
        { start: 400, limit: 200, sort: ['id:asc'] },
        { start: 600, limit: 200, sort: ['id:asc'] },
        { start: 800, limit: 200, sort: ['id:asc'] },
        { start: 1000, limit: 200, sort: ['id:asc'] },
      ]
    );
    assert.equal(summary.created_players, 0);
    assert.equal(ctx.players.length, 1050);
    assert.equal(ctx.roundScores.length, 1);
    assert.equal(ctx.roundScores[0].player.documentId, 'doc-1050');
  });

  it('clamps pageSize <= 0 to 1 in loadAllPlayers to prevent infinite loop', async () => {
    const ctx = createMockStrapi({
      players: [{ name: 'P1' }, { name: 'P2' }],
    });

    const loadedZero = await loadAllPlayers(ctx.strapi, 0);
    assert.equal(loadedZero.length, 2);
    assert.ok(ctx.playerFindManyCalls.every((c) => c.limit === 1));

    ctx.playerFindManyCalls.length = 0;
    const loadedNegative = await loadAllPlayers(ctx.strapi, -5);
    assert.equal(loadedNegative.length, 2);
    assert.ok(ctx.playerFindManyCalls.every((c) => c.limit === 1));
  });
});

describe('R1: Priority-based player matching & conflict resolution', () => {
  it('prevents matching same-name player when challonge_username conflicts and creates "An (2)"', async () => {
    const ctx = createMockStrapi({
      players: [{ documentId: 'doc-an-1', name: 'An', challonge_username: 'an_01' }],
    });

    const p = { id: 1, display_name: 'An', username: 'an_02' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([p]),
      'test-slug'
    );

    assert.equal(summary.created_players, 1);
    assert.equal(ctx.players.length, 2);
    assert.deepEqual(ctx.playerCreateCalls[0], {
      name: 'An (2)',
      nickname: 'an_02',
      challonge_username: 'an_02',
    });
  });

  it('matches player B ("An (2)", an_02) in Pass 1 via challonge_username even when A ("An", an_01) appears first', async () => {
    const ctx = createMockStrapi({
      players: [
        { documentId: 'doc-an-1', name: 'An', challonge_username: 'an_01' },
        { documentId: 'doc-an-2', name: 'An (2)', challonge_username: 'an_02' },
      ],
    });

    const p = { id: 1, display_name: 'An', username: 'an_02' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([p], [
        { participant: p, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );

    assert.equal(summary.created_players, 0);
    assert.equal(ctx.roundScores[0].player.documentId, 'doc-an-2');
  });

  it('matches unlinked existing player C ("Minh", null) in Pass 2 and backfills challonge_username', async () => {
    const ctx = createMockStrapi({
      players: [{ documentId: 'doc-minh', name: 'Minh', challonge_username: null }],
    });

    const p = { id: 1, display_name: 'Minh', username: 'minh_99' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([p]),
      'test-slug'
    );

    assert.equal(summary.created_players, 0);
    assert.equal(ctx.playerUpdateCalls.length, 1);
    assert.deepEqual(ctx.playerUpdateCalls[0], {
      documentId: 'doc-minh',
      data: { challonge_username: 'minh_99' },
    });
    assert.equal(ctx.players[0].challonge_username, 'minh_99');
  });

  it('matches existing player D ("Binh", binh_01) with empty incoming username in Pass 2 without overwriting challonge_username', async () => {
    const ctx = createMockStrapi({
      players: [{ documentId: 'doc-binh', name: 'Binh', challonge_username: 'binh_01' }],
    });

    const p = { id: 1, display_name: 'Binh', username: '' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([p], [
        { participant: p, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );

    assert.equal(summary.created_players, 0);
    assert.equal(ctx.playerUpdateCalls.length, 0);
    assert.equal(ctx.players[0].challonge_username, 'binh_01');
    assert.equal(ctx.roundScores[0].player.documentId, 'doc-binh');
  });

  it('protects against participant order: earlier empty-username participant does not steal Phase A challonge_username match', async () => {
    const ctx = createMockStrapi({
      players: [{ documentId: 'docA', name: 'An', challonge_username: 'an_01' }],
    });

    const pGuest = { id: 1, display_name: 'An', username: '' };
    const pLinked = { id: 2, display_name: 'An', username: 'an_01' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed(
        [pGuest, pLinked],
        [
          { participant: pGuest, round_number: 1, result: 'loss', points: 0, opponent_name: 'An', note: null },
          { participant: pLinked, round_number: 1, result: 'win', points: 1, opponent_name: 'An', note: null },
        ]
      ),
      'test-slug'
    );

    assert.equal(summary.created_players, 1);
    const createdDoc = ctx.players.find((p) => p.name === 'An (2)')!;
    assert.ok(createdDoc);

    const guestScore = ctx.roundScores.find((s) => s.player.documentId === createdDoc.documentId);
    const linkedScore = ctx.roundScores.find((s) => s.player.documentId === 'docA');
    assert.equal(guestScore?.points, 0);
    assert.equal(linkedScore?.points, 1);
  });

  it('tie-breaks duplicate challonge_username in Phase A preferring name, then nickname, then first candidate', async () => {
    // 1) Prefer matching name
    const ctxName = createMockStrapi({
      players: [
        { documentId: 'doc1', name: 'An', nickname: null, challonge_username: 'shared_user' },
        { documentId: 'doc2', name: 'Binh', nickname: null, challonge_username: 'shared_user' },
      ],
    });
    const pName = { id: 1, display_name: 'Binh', username: 'shared_user' };
    await syncParsedChallongeIntoTournament(
      ctxName.strapi,
      ctxName.tournament,
      makeParsed([pName], [
        { participant: pName, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );
    assert.equal(ctxName.roundScores[0].player.documentId, 'doc2');

    // 2) Prefer matching nickname when name does not match
    const ctxNick = createMockStrapi({
      players: [
        { documentId: 'doc1', name: 'An', nickname: 'Alpha', challonge_username: 'shared_user' },
        { documentId: 'doc2', name: 'Chi', nickname: 'Binh', challonge_username: 'shared_user' },
      ],
    });
    const pNick = { id: 1, display_name: 'Binh', username: 'shared_user' };
    await syncParsedChallongeIntoTournament(
      ctxNick.strapi,
      ctxNick.tournament,
      makeParsed([pNick], [
        { participant: pNick, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );
    assert.equal(ctxNick.roundScores[0].player.documentId, 'doc2');

    // 3) Fallback to first candidate when neither name nor nickname matches
    const ctxFirst = createMockStrapi({
      players: [
        { documentId: 'doc1', name: 'An', nickname: 'Alpha', challonge_username: 'shared_user' },
        { documentId: 'doc2', name: 'Chi', nickname: 'Beta', challonge_username: 'shared_user' },
      ],
    });
    const pFirst = { id: 1, display_name: 'Zed', username: 'shared_user' };
    await syncParsedChallongeIntoTournament(
      ctxFirst.strapi,
      ctxFirst.tournament,
      makeParsed([pFirst], [
        { participant: pFirst, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );
    assert.equal(ctxFirst.roundScores[0].player.documentId, 'doc1');
  });

  it('orders Phase B sub-passes so unlinked DB player binds to username-carrying participant before empty-username participant', async () => {
    const ctx = createMockStrapi({
      players: [{ documentId: 'docUnlinked', name: 'Minh', challonge_username: null }],
    });

    const pGuest = { id: 1, display_name: 'Minh', username: '' };
    const pNamed = { id: 2, display_name: 'Minh', username: 'minh_99' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed(
        [pGuest, pNamed],
        [
          { participant: pGuest, round_number: 1, result: 'loss', points: 0, opponent_name: 'Minh', note: null },
          { participant: pNamed, round_number: 1, result: 'win', points: 1, opponent_name: 'Minh', note: null },
        ]
      ),
      'test-slug'
    );

    assert.equal(summary.created_players, 1);
    const createdDoc = ctx.players.find((p) => p.name === 'Minh (2)')!;
    assert.ok(createdDoc);
    assert.equal(createdDoc.challonge_username, null);
    assert.equal(createdDoc.nickname, null);

    assert.equal(ctx.playerUpdateCalls.length, 1);
    assert.deepEqual(ctx.playerUpdateCalls[0], {
      documentId: 'docUnlinked',
      data: { challonge_username: 'minh_99' },
    });

    const namedScore = ctx.roundScores.find((s) => s.player.documentId === 'docUnlinked');
    const guestScore = ctx.roundScores.find((s) => s.player.documentId === createdDoc.documentId);
    assert.equal(namedScore?.points, 1);
    assert.equal(guestScore?.points, 0);
  });

  it('falls back to nickname matching when name does not match', async () => {
    const ctx = createMockStrapi({
      players: [
        { documentId: 'doc-nick', name: 'Nguyễn Văn X', nickname: 'YugiPro', challonge_username: null },
      ],
    });

    const p = { id: 1, display_name: 'YugiPro', username: '' };
    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([p], [
        { participant: p, round_number: 1, result: 'win', points: 1, opponent_name: null, note: null },
      ]),
      'test-slug'
    );

    assert.equal(summary.created_players, 0);
    assert.equal(ctx.roundScores[0].player.documentId, 'doc-nick');
  });
});

describe('R2 & R3: Intra-tournament deduplication, suffix creation, and nickname rules', () => {
  it('assigns distinct documentIds and "(2)"/"(3)" suffixes to 3 same-name empty-username participants with zero score overwrites', async () => {
    const ctx = createMockStrapi();

    const p1 = { id: 1, display_name: 'Phong', username: '' };
    const p2 = { id: 2, display_name: 'Phong', username: '' };
    const p3 = { id: 3, display_name: 'Phong', username: '' };

    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed(
        [p1, p2, p3],
        [
          { participant: p1, round_number: 1, result: 'win', points: 3, opponent_name: 'Phong', note: null },
          { participant: p2, round_number: 1, result: 'draw', points: 1, opponent_name: 'Phong', note: null },
          { participant: p3, round_number: 1, result: 'loss', points: 0, opponent_name: 'Phong', note: null },
        ]
      ),
      'test-slug'
    );

    assert.equal(summary.created_players, 3);
    assert.equal(summary.created_scores, 3);
    assert.equal(summary.updated_scores, 0);

    assert.deepEqual(
      ctx.players.map((p) => p.name),
      ['Phong', 'Phong (2)', 'Phong (3)']
    );
    const playerDocIds = new Set(ctx.players.map((p) => p.documentId));
    assert.equal(playerDocIds.size, 3);

    const scoreDocIds = new Set(ctx.roundScores.map((s) => s.player.documentId));
    assert.equal(scoreDocIds.size, 3);
    assert.deepEqual(
      ctx.roundScores.map((s) => s.points).sort((a, b) => a - b),
      [0, 1, 3]
    );
  });

  it('sets nickname=null and challonge_username=null when username is empty, and both to username when non-empty (R3)', async () => {
    const ctx = createMockStrapi();

    const pEmpty = { id: 1, display_name: 'Lê Chu Thanh Phong', username: '' };
    const pWithUser = { id: 2, display_name: 'Nguyễn Văn A', username: 'nguyenvana_ygo' };

    const summary = await syncParsedChallongeIntoTournament(
      ctx.strapi,
      ctx.tournament,
      makeParsed([pEmpty, pWithUser]),
      'test-slug'
    );

    assert.equal(summary.created_players, 2);
    assert.deepEqual(ctx.playerCreateCalls, [
      {
        name: 'Nguyễn Văn A',
        nickname: 'nguyenvana_ygo',
        challonge_username: 'nguyenvana_ygo',
      },
      {
        name: 'Lê Chu Thanh Phong',
        nickname: null,
        challonge_username: null,
      },
    ]);
  });
});
