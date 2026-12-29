import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoundScoresFromStanding,
  sanitizeImportedScheduleItem,
} from '../src/utils/import-helpers';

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
