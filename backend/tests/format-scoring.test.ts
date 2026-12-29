import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSeasonLeaderboardForFormat,
  normalizeFormatFilter,
  normalizeTournamentFormat,
} from '../src/utils/scoring';

describe('Dynamic tournament format helpers & leaderboard breakdown', () => {
  it('normalizes tournament format and query format filter dynamically', () => {
    assert.equal(normalizeTournamentFormat(undefined), 'edison');
    assert.equal(normalizeTournamentFormat(''), 'edison');
    assert.equal(normalizeTournamentFormat('EDISON'), 'edison');
    assert.equal(normalizeTournamentFormat('hat'), 'hat');
    assert.equal(normalizeTournamentFormat('HAT'), 'hat');
    assert.equal(normalizeTournamentFormat('GOAT'), 'goat');

    assert.equal(normalizeFormatFilter(undefined), 'all');
    assert.equal(normalizeFormatFilter('all'), 'all');
    assert.equal(normalizeFormatFilter('edison'), 'edison');
    assert.equal(normalizeFormatFilter('HAT'), 'hat');
    assert.equal(normalizeFormatFilter('Goat'), 'goat');
  });

  it('computes combined total and separate EDISON / HAT / custom format breakdowns with bonuses', () => {
    const p1 = { id: 1, documentId: 'p1', name: 'Kaiba', nickname: null, challonge_username: null };
    const p2 = { id: 2, documentId: 'p2', name: 'Yami', nickname: null, challonge_username: null };

    const tournaments = [
      {
        id: 10,
        documentId: 't-edison',
        name: 'Weekly Edison',
        slug: 'weekly-edison',
        status: 'completed',
        tier: 'weekly',
        format: 'edison',
        start_date: '2027-01-05T19:00:00.000Z',
        scoring_rule: { win: 1, draw: 0.5, loss: 0, bye: 1, top4_bonus: 1, top8_bonus: 0 },
      },
      {
        id: 11,
        documentId: 't-hat',
        name: 'Monthly HAT',
        slug: 'monthly-hat',
        status: 'completed',
        tier: 'monthly',
        format: 'hat',
        start_date: '2027-01-12T19:00:00.000Z',
        scoring_rule: { win: 1, draw: 0.5, loss: 0, bye: 1, top4_bonus: 2, top8_bonus: 0 },
      },
    ];

    const scores = [
      // Edison: p1 wins (1+1 bonus=2), p2 loses (0+1 bonus=1)
      { tournament: { documentId: 't-edison' }, player: p1, points: 1, result: 'win' },
      { tournament: { documentId: 't-edison' }, player: p2, points: 0, result: 'loss' },
      // HAT: p2 wins (1+2 bonus=3), p1 draws (0.5+2 bonus=2.5)
      { tournament: { documentId: 't-hat' }, player: p2, points: 1, result: 'win' },
      { tournament: { documentId: 't-hat' }, player: p1, points: 0.5, result: 'draw' },
    ];

    // ALL mode: p1 total = 4.5 (E=2, H=2.5), p2 total = 4.0 (E=1, H=3)
    const allRes = computeSeasonLeaderboardForFormat(tournaments, scores, 'all');
    assert.equal(allRes.tournaments.length, 2);
    assert.equal(allRes.leaderboard[0].player.documentId, 'p1');
    assert.equal(allRes.leaderboard[0].total_points, 4.5);
    assert.deepEqual(
      {
        edisonPts: allRes.leaderboard[0].byFormat.edison.points,
        edisonTournaments: allRes.leaderboard[0].byFormat.edison.tournaments_count,
        hatPts: allRes.leaderboard[0].byFormat.hat.points,
        hatTournaments: allRes.leaderboard[0].byFormat.hat.tournaments_count,
      },
      { edisonPts: 2, edisonTournaments: 1, hatPts: 2.5, hatTournaments: 1 }
    );

    // EDISON mode: p1=2 (win), p2=1 (loss)
    const edisonRes = computeSeasonLeaderboardForFormat(tournaments, scores, 'edison');
    assert.equal(edisonRes.tournaments.length, 1);
    assert.equal(edisonRes.leaderboard[0].player.documentId, 'p1');
    assert.equal(edisonRes.leaderboard[0].total_points, 2);
    assert.equal(edisonRes.leaderboard[0].byFormat.hat.points, 2.5);

    // HAT mode: p2=3 (win), p1=2.5 (draw)
    const hatRes = computeSeasonLeaderboardForFormat(tournaments, scores, 'hat');
    assert.equal(hatRes.tournaments.length, 1);
    assert.equal(hatRes.leaderboard[0].player.documentId, 'p2');
    assert.equal(hatRes.leaderboard[0].total_points, 3);
    assert.equal(hatRes.leaderboard[0].byFormat.edison.points, 1);

    // Custom dynamic format (e.g. GOAT)
    const withGoatTournaments = [
      ...tournaments,
      {
        id: 12,
        documentId: 't-goat',
        name: 'Goat Special',
        slug: 'goat-special',
        status: 'completed',
        tier: 'fun',
        format: 'goat',
        start_date: '2027-01-19T19:00:00.000Z',
        scoring_rule: { win: 1, draw: 0.5, loss: 0, bye: 1, top4_bonus: 0, top8_bonus: 0 },
      },
    ];
    const withGoatScores = [
      ...scores,
      { tournament: { documentId: 't-goat' }, player: p1, points: 1, result: 'win' },
    ];
    const goatAll = computeSeasonLeaderboardForFormat(
      withGoatTournaments,
      withGoatScores,
      'all',
      ['edison', 'hat', 'goat']
    );
    assert.equal(goatAll.leaderboard[0].byFormat.goat.points, 1);
    assert.equal(goatAll.leaderboard[0].total_points, 5.5);

    const goatOnly = computeSeasonLeaderboardForFormat(
      withGoatTournaments,
      withGoatScores,
      'goat',
      ['edison', 'hat', 'goat']
    );
    assert.equal(goatOnly.tournaments.length, 1);
    assert.equal(goatOnly.leaderboard[0].total_points, 1);
  });
});
