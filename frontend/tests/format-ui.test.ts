import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FORMAT_FILTER_TABS,
  formatIconSrc,
  formatLabel,
  formatShortLetter,
  matchesFormatFilter,
  normalizeFormatFilter,
  normalizeTournamentFormat,
} from '../utils/format.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(frontendRoot, relPath), 'utf8');
}

describe('Format utilities (EDISON / HAT)', () => {
  it('normalizes tournament format dynamically with edison fallback when empty', () => {
    assert.equal(normalizeTournamentFormat('edison'), 'edison');
    assert.equal(normalizeTournamentFormat('hat'), 'hat');
    assert.equal(normalizeTournamentFormat(null), 'edison');
    assert.equal(normalizeTournamentFormat(undefined), 'edison');
    assert.equal(normalizeTournamentFormat('goat'), 'goat');
  });

  it('normalizes format filter across all and dynamic format slugs', () => {
    assert.equal(normalizeFormatFilter('all'), 'all');
    assert.equal(normalizeFormatFilter('edison'), 'edison');
    assert.equal(normalizeFormatFilter('hat'), 'hat');
    assert.equal(normalizeFormatFilter('GOAT'), 'goat');
    assert.equal(normalizeFormatFilter(undefined), 'all');
  });

  it('formats labels and matches filters accurately', () => {
    assert.equal(formatLabel('edison'), 'EDISON');
    assert.equal(formatLabel('hat'), 'HAT');
    assert.equal(formatLabel('goat'), 'GOAT');
    assert.equal(formatShortLetter('edison'), 'E');
    assert.equal(formatShortLetter('hat'), 'H');
    assert.equal(formatShortLetter('goat'), 'GOA');
    assert.equal(formatIconSrc('edison'), '/images/formats/edison-dandy.webp');
    assert.equal(formatIconSrc('hat'), '/images/formats/hat-morall.webp');
    assert.equal(formatIconSrc('goat'), '');

    assert.equal(matchesFormatFilter('edison', 'all'), true);
    assert.equal(matchesFormatFilter('hat', 'all'), true);
    assert.equal(matchesFormatFilter('edison', 'edison'), true);
    assert.equal(matchesFormatFilter('hat', 'edison'), false);
    assert.equal(matchesFormatFilter('hat', 'hat'), true);
    assert.equal(matchesFormatFilter(null, 'edison'), true);

    assert.deepEqual(
      FORMAT_FILTER_TABS.map((t) => t.value),
      ['all', 'edison', 'hat']
    );
  });
});

describe('Dynamic Formats & UI integration contracts', () => {
  it('leaderboard page renders dynamic format tabs with icons and passes formatMode to LeaderboardTable', () => {
    const page = readFrontend('pages/leaderboard.vue');
    const table = readFrontend('components/LeaderboardTable.vue');
    const icon = readFrontend('components/FormatIcon.vue');
    const badge = readFrontend('components/FormatBadge.vue');
    const store = readFrontend('stores/formats.ts');

    assert.match(store, /getTournamentFormats/);
    assert.match(store, /createFormat/);
    assert.match(icon, /getFormatIconUrl/);
    assert.match(badge, /<FormatIcon/);
    assert.doesNotMatch(badge, /\{\{\s*label\s*\}\}/);

    assert.match(page, /formatTabs/);
    assert.match(page, /formatsStore\.activeFormats/);
    assert.match(page, /<FormatIcon v-else :format="tab\.value"/);
    assert.match(page, /:format-mode="selectedFormat"/);

    assert.match(table, /formatMode === 'all' && entry\.byFormat/);
    assert.match(table, /visibleFormatKeys\(entry\)/);
    assert.match(table, /<FormatIcon :format="fmtKey" size="xs" \/>/);
    assert.match(table, /<FormatIcon[\s\S]*:format="t\.tournament_format"/);
    assert.match(table, /sortBy = ref<'points' \| 'wins'>\('points'\)/);
  });

  it('calendar, tournaments list, tournament detail, and player profile integrate dynamic format filtering and icons', () => {
    const toolbar = readFrontend('components/calendar/CalendarToolbar.vue');
    const grid = readFrontend('components/calendar/CalendarGrid.vue');
    const dayPanel = readFrontend('components/calendar/CalendarDayPanel.vue');
    const calendarPage = readFrontend('pages/calendar.vue');
    const tournamentsPage = readFrontend('pages/tournaments/index.vue');
    const rowCard = readFrontend('components/TournamentRowCard.vue');
    const detailPage = readFrontend('pages/tournaments/[id].vue');
    const playerPage = readFrontend('pages/players/[id].vue');

    assert.match(toolbar, /update:formatFilter/);
    assert.match(toolbar, /formatsStore\.activeFormats/);
    assert.match(toolbar, /<FormatIcon v-else :format="fp\.value"/);
    assert.match(grid, /<FormatIcon :format="item\.format" size="xs" \/>/);
    assert.match(dayPanel, /<FormatBadge :format="item\.format"/);
    assert.match(calendarPage, /matchesFormatFilter\(t\.format, formatFilter\.value\)/);
    assert.match(tournamentsPage, /matchesFormatFilter\(t\.format, filterFormat\.value\)/);
    assert.match(tournamentsPage, /<FormatIcon v-else :format="ft\.value"/);
    assert.match(rowCard, /<FormatBadge :format="tournament\.format"/);
    assert.match(detailPage, /<FormatBadge :format="tournament\.format"/);

    assert.match(playerPage, /summaryByFormat/);
    assert.match(playerPage, /formatsStore\.activeFormats/);
    assert.match(playerPage, /<FormatIcon :format="card\.key" size="md" \/>/);
    assert.match(playerPage, /<FormatIcon v-else :format="tab\.value"/);
    assert.match(playerPage, /<FormatBadge :format="t\.format"/);
  });

  it('admin and calendar schedule forms allow selecting dynamic formats and opening FormatManagerModal', () => {
    const modal = readFrontend('components/calendar/TournamentScheduleModal.vue');
    const admin = readFrontend('pages/admin/index.vue');
    const manager = readFrontend('components/FormatManagerModal.vue');

    assert.match(manager, /createFormat/);
    assert.match(manager, /updateFormat/);
    assert.match(manager, /deleteFormat/);
    assert.match(manager, /uploadFile/);

    assert.match(modal, /formatsStore\.activeFormats/);
    assert.match(modal, /<FormatManagerModal/);
    assert.match(modal, /<FormatIcon :format="fmt\.slug"/);
    assert.match(modal, /format: form\.format/);
    assert.doesNotMatch(modal, /\bslug:\s*/);

    assert.match(admin, /formatsStore\.activeFormats/);
    assert.match(admin, /<FormatManagerModal/);
    assert.match(admin, /<FormatIcon :format="fmt\.slug"/);
    assert.match(admin, /format: tournamentForm\.format/);
    assert.match(admin, /<FormatBadge :format="t\.format"/);
  });
});
