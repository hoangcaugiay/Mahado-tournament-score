import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIDEBAR_TIER_GROUPS } from '../utils/format.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(frontendRoot, relPath), 'utf8');
}

describe('SPEC §4: R1 Header (Navbar.vue) & Sidebar (SidebarNav.vue) & Layout contracts', () => {
  it('Navbar.vue renders the 3 primary nav tabs in exact order with CalendarDays icon, rounded-lg active cyan style, ThemeToggle, and auth link', () => {
    const navbar = readFrontend('components/Navbar.vue');

    assert.match(
      navbar,
      /hasSidebar\s*=\s*computed\([\s\S]*route\.path\s*===\s*'\/calendar'[\s\S]*route\.path\s*===\s*'\/leaderboard'[\s\S]*route\.path\.startsWith\('\/tournaments'\)/
    );

    const calendarIdx = navbar.indexOf("to: '/calendar'");
    const leaderboardIdx = navbar.indexOf("to: '/leaderboard'");
    const tournamentsIdx = navbar.indexOf("to: '/tournaments'");
    assert.ok(calendarIdx > -1 && leaderboardIdx > -1 && tournamentsIdx > -1);
    assert.ok(
      calendarIdx < leaderboardIdx && leaderboardIdx < tournamentsIdx,
      'navTabs must order /calendar -> /leaderboard -> /tournaments'
    );

    assert.match(navbar, /to:\s*'\/calendar'[\s\S]*label:\s*'Lịch giải đấu'[\s\S]*icon:\s*CalendarDays/);
    assert.match(navbar, /to:\s*'\/leaderboard'[\s\S]*label:\s*'Bảng xếp hạng'[\s\S]*icon:\s*BarChart3/);
    assert.match(navbar, /to:\s*'\/tournaments'[\s\S]*label:\s*'Tất cả giải đấu'[\s\S]*icon:\s*List/);

    assert.match(navbar, /rounded-lg border[\s\S]*border-accent\/40 bg-accent\/15 font-semibold text-accent/);
    assert.match(navbar, /<ThemeToggle\s*\/>/);
    assert.match(navbar, /auth\.isAuthenticated\s*\?\s*'Quản trị'\s*:\s*'Đăng nhập'/);
    assert.match(navbar, /overflow-x-auto[\s\S]*md:hidden/);
  });

  it('SidebarNav.vue defines 5 numbered items 01..05 in exact order and routes', () => {
    const sidebar = readFrontend('components/SidebarNav.vue');

    const idx01 = sidebar.indexOf("index: '01'");
    const idx02 = sidebar.indexOf("index: '02'");
    const idx03 = sidebar.indexOf('SIDEBAR_TIER_GROUPS.forEach');
    assert.ok(idx01 > -1 && idx02 > -1 && idx03 > -1);
    assert.ok(idx01 < idx02 && idx02 < idx03);

    assert.match(
      sidebar,
      /index:\s*'01'[\s\S]*label:\s*'Lịch giải đấu'[\s\S]*to:\s*'\/calendar'[\s\S]*matchPath:\s*'\/calendar'/
    );
    assert.match(
      sidebar,
      /index:\s*'02'[\s\S]*label:\s*'Bảng xếp hạng mùa'[\s\S]*to:\s*'\/leaderboard'[\s\S]*matchPath:\s*'\/leaderboard'/
    );

    assert.deepEqual(
      SIDEBAR_TIER_GROUPS.map((g, i) => ({
        index: String(i + 3).padStart(2, '0'),
        key: g.key,
        label: g.label,
        queryTier: g.key === 'special' ? 'major' : g.key,
      })),
      [
        { index: '03', key: 'weekly', label: 'Weekly / Local', queryTier: 'weekly' },
        { index: '04', key: 'monthly', label: 'Monthly Cup', queryTier: 'monthly' },
        {
          index: '05',
          key: 'special',
          label: 'Championship / Special',
          queryTier: 'major',
        },
      ]
    );

    assert.match(sidebar, /if \(item\.matchPath === '\/calendar'\)\s*\{\s*return route\.path === '\/calendar';/);
    assert.match(sidebar, /if \(idx < 0\)\s*\{\s*indicatorVisible\.value = false;/);
  });

  it('layouts/default.vue and stores/tournamentData.ts integrate /calendar split layout and SWR sync', () => {
    const layout = readFrontend('layouts/default.vue');
    assert.match(layout, /isSplitPage[\s\S]*route\.path === '\/calendar'[\s\S]*route\.path === '\/leaderboard'/);
    assert.match(layout, /allowAllSeasons[\s\S]*route\.path === '\/calendar'/);

    const indexPage = readFrontend('pages/index.vue');
    assert.match(indexPage, /navigateTo\('\/calendar',\s*\{\s*replace:\s*true\s*\}\)/);
    assert.equal(fs.existsSync(path.join(frontendRoot, 'pages/leaderboard.vue')), true);

    const store = readFrontend('stores/tournamentData.ts');
    assert.match(store, /'leaderboard'\s*\|\s*'tournaments'\s*\|\s*'tournament-detail'\s*\|\s*'player'\s*\|\s*'calendar'\s*\|\s*'other'/);
    assert.match(store, /ctx\.kind === 'calendar'[\s\S]*ensureTournaments\(/);
  });
});

describe('SPEC §5: R5 Calendar page & component inventory and structural contracts', () => {
  const requiredFiles = [
    'pages/calendar.vue',
    'components/calendar/CalendarStats.vue',
    'components/calendar/CalendarToolbar.vue',
    'components/calendar/CalendarGrid.vue',
    'components/calendar/CalendarDayPanel.vue',
    'components/calendar/TournamentScheduleModal.vue',
  ];

  it('contains all 5 calendar components and pages/calendar.vue', () => {
    for (const rel of requiredFiles) {
      assert.equal(
        fs.existsSync(path.join(frontendRoot, rel)),
        true,
        `missing expected file ${rel}`
      );
    }
  });

  it('pages/calendar.vue wires CalendarStats with unfiltered allSeasonTournaments and syncs month/date navigation', () => {
    const page = readFrontend('pages/calendar.vue');

    assert.match(page, /<h1 class="mahado-display-title">LỊCH GIẢI ĐẤU<\/h1>/);
    assert.match(page, /<ApiErrorState/);
    assert.match(page, /<CalendarStats[\s\S]*:tournaments="allSeasonTournaments"/);
    assert.match(page, /<CalendarToolbar[\s\S]*:is-admin="auth\.isAdmin"/);
    assert.match(page, /<CalendarGrid[\s\S]*:is-admin="auth\.isAdmin"/);
    assert.match(page, /<CalendarDayPanel[\s\S]*:is-admin="auth\.isAdmin"/);
    assert.match(page, /dataStore\.invalidateAll\(\);\s*await dataStore\.ensureTournaments\(/);
    assert.match(page, /function handleSelectDate\(dateKey: string\)[\s\S]*currentYear\.value = y;[\s\S]*currentMonth\.value = m;/);
  });

  it('CalendarGrid.vue enforces Monday-first T2..CN headers, max 2 pills + overflow counter', () => {
    const grid = readFrontend('components/calendar/CalendarGrid.vue');
    assert.match(
      grid,
      /WEEKDAY_LABELS\s*=\s*\['T2',\s*'T3',\s*'T4',\s*'T5',\s*'T6',\s*'T7',\s*'CN'\]/
    );
    assert.match(grid, /\.slice\(0,\s*2\)/);
    assert.match(grid, /\+\{\{\s*extraCount\(cell\.dateKey\)\s*\}\}\s*giải khác/);
    assert.match(grid, /Hôm nay/);
  });

  it('CalendarDayPanel.vue gracefully displays Chưa chốt DS when 0 players recorded', () => {
    const panel = readFrontend('components/calendar/CalendarDayPanel.vue');
    assert.match(panel, /playersCount > 0 \? `\$\{playersCount\} Người chơi` : 'Chưa chốt DS'/);
    assert.match(panel, /Format: Swiss Round/);
  });

  it('TournamentScheduleModal.vue handles active-season default, preserves scoring_rule on edit, and clears blank Challonge fields', () => {
    const modal = readFrontend('components/calendar/TournamentScheduleModal.vue');
    const page = readFrontend('pages/calendar.vue');

    assert.match(modal, /seasonOptions\.value\.find\(\(s\)\s*=>\s*s\.status === 'active'\)/);
    assert.match(modal, /if \(!props\.tournament\)\s*\{\s*payload\.scoring_rule = \{ \.\.\.DEFAULT_SCORING_RULE \};/);
    assert.match(modal, /const challongeUrl = trimmedChallongeUrl \? trimmedChallongeUrl : null;/);
    assert.match(modal, /const challongeSlug = challongeUrl \? extractChallongeSlug\(challongeUrl\) \|\| null : null;/);
    assert.doesNotMatch(modal, /\bslug:\s*/);
    assert.match(page, /const \{ scoring_rule: _omit, \.\.\.updatePayload \} = payload;/);
  });
});

describe('SPEC §1 & §5: R5 RBAC gating (auth.isAdmin / isAdmin)', () => {
  it('gates all Create/Edit/Delete UI triggers behind isAdmin / auth.isAdmin', () => {
    const toolbar = readFrontend('components/calendar/CalendarToolbar.vue');
    const grid = readFrontend('components/calendar/CalendarGrid.vue');
    const panel = readFrontend('components/calendar/CalendarDayPanel.vue');
    const page = readFrontend('pages/calendar.vue');

    // Toolbar "+ Thêm giải mới"
    assert.match(toolbar, /<div v-if="isAdmin"[\s\S]*<span>Thêm giải mới<\/span>/);

    // CalendarGrid quick-add "+"
    assert.match(grid, /<(?:div|button)\s+v-if="isAdmin"[\s\S]*@click\.stop="emit\('add-on-date', cell\.dateKey\)"/);

    // CalendarDayPanel Edit/Delete buttons + bottom "+ Lên lịch giải mới vào"
    assert.match(
      panel,
      /<div v-if="isAdmin"[\s\S]*@click="emit\('edit', item\)"[\s\S]*<Pencil[\s\S]*@click="emit\('delete', item\)"[\s\S]*<Trash2/
    );
    assert.match(
      panel,
      /<button\s+v-if="isAdmin"[\s\S]*@click="emit\('create-on-date', dateKey\)"[\s\S]*Lên lịch giải mới vào/
    );

    // Page-level modal & runtime guards
    assert.match(page, /<TournamentScheduleModal\s+v-if="auth\.isAdmin"/);
    assert.match(page, /v-if="auth\.isAdmin && deleteTarget"/);
    assert.match(page, /function openCreateModal[\s\S]*if \(!auth\.isAdmin\) return;/);
    assert.match(page, /function openEditModal[\s\S]*if \(!auth\.isAdmin\) return;/);
    assert.match(page, /async function handleModalSubmit[\s\S]*if \(!auth\.isAdmin\) return;/);
    assert.match(page, /function requestDelete[\s\S]*if \(!auth\.isAdmin\) return;/);
    assert.match(page, /async function confirmDelete[\s\S]*if \(!auth\.isAdmin \|\| !deleteTarget\.value\) return;/);
  });
});

describe('SPEC §2 & §3: R5 Timezone utilities & Strapi v5 documentId contracts', () => {
  it('calendar components and page use utils/calendar helpers rather than local Date formatting', () => {
    const page = readFrontend('pages/calendar.vue');
    const grid = readFrontend('components/calendar/CalendarGrid.vue');
    const panel = readFrontend('components/calendar/CalendarDayPanel.vue');
    const stats = readFrontend('components/calendar/CalendarStats.vue');
    const modal = readFrontend('components/calendar/TournamentScheduleModal.vue');

    assert.match(page, /from '~\/utils\/calendar'/);
    assert.match(page, /getVnTodayDateKey/);
    assert.match(page, /getVnCurrentYearMonth/);
    assert.match(page, /toVnDateKey/);

    assert.match(grid, /from '~\/utils\/calendar'/);
    assert.match(grid, /buildCalendarGridDays/);
    assert.match(grid, /toVnTimeString/);

    assert.match(panel, /from '~\/utils\/calendar'/);
    assert.match(panel, /formatVnFullDate/);
    assert.match(panel, /formatVnDayMonth/);
    assert.match(panel, /toVnTimeString/);

    assert.match(stats, /from '~\/utils\/calendar'/);
    assert.match(stats, /computeMonthCalendarStats/);
    assert.match(stats, /formatVnDayMonth/);

    assert.match(modal, /from '~\/utils\/calendar'/);
    assert.match(modal, /fromVnDateAndTime/);
    assert.match(modal, /toVnDateKey/);
    assert.match(modal, /toVnTimeString/);
    assert.match(modal, /getVnTodayDateKey/);
  });

  it('uses Strapi v5 documentId for PUT/DELETE mutations and tournament detail links', () => {
    const page = readFrontend('pages/calendar.vue');
    const panel = readFrontend('components/calendar/CalendarDayPanel.vue');

    assert.match(page, /api\.updateTournament\(editingTournament\.value\.documentId,\s*updatePayload\)/);
    assert.match(page, /api\.deleteTournament\(target\.documentId\)/);
    assert.match(panel, /:to="`\/tournaments\/\$\{item\.documentId\}`"/);
  });
});

describe('Season auto-jump calendar view integration contracts (pages/calendar.vue)', () => {
  it('uses resolveSeasonCalendarView and looks up season explicitly via seasonsStore.selectedSeasonId (never seasonsStore.selectedSeason)', () => {
    const page = readFrontend('pages/calendar.vue');

    assert.match(page, /import\s*\{[\s\S]*resolveSeasonCalendarView[\s\S]*\}\s*from\s*'~\/utils\/calendar'/);
    assert.match(page, /resolveSeasonCalendarView\s*\(\s*selectedSeasonObj\.value\s*\)/);

    assert.match(page, /if\s*\(\s*!seasonsStore\.selectedSeasonId\s*\)\s*return\s+null;/);
    assert.match(
      page,
      /seasonsStore\.seasons\.find\(\s*\(?s\)?\s*=>\s*s\.documentId\s*===\s*seasonsStore\.selectedSeasonId\s*\)/
    );
    assert.doesNotMatch(page, /\bseasonsStore\.selectedSeason\b/);
  });

  it('watches [seasonsStore.loaded, seasonsStore.selectedSeasonId] with { immediate: true } and tracks manual navigation', () => {
    const page = readFrontend('pages/calendar.vue');

    assert.match(
      page,
      /watch\(\s*\(\)\s*=>\s*\[\s*seasonsStore\.loaded\s*,\s*seasonsStore\.selectedSeasonId\s*\][\s\S]*?,\s*\{\s*immediate:\s*true\s*\}\s*\)/
    );

    assert.match(page, /const\s+hasUserNavigated\s*=\s*ref\(false\)/);
    assert.match(page, /function\s+goToPrevMonth\s*\(\s*\)[\s\S]*?(?=\n(?:async\s+)?function\s)/);

    for (const fnSig of [
      /function\s+goToPrevMonth\s*\(\s*\)([\s\S]*?)(?=\n(?:async\s+)?function\s)/,
      /function\s+goToNextMonth\s*\(\s*\)([\s\S]*?)(?=\n(?:async\s+)?function\s)/,
      /function\s+goToToday\s*\(\s*\)([\s\S]*?)(?=\n(?:async\s+)?function\s)/,
      /function\s+handleSelectDate\s*\(\s*dateKey:\s*string\s*\)([\s\S]*?)(?=\n(?:async\s+)?function\s)/,
    ]) {
      const m = page.match(fnSig);
      assert.ok(m, `expected function matching ${fnSig}`);
      assert.match(m[1], /hasUserNavigated\.value\s*=\s*true/);
    }
  });
});
