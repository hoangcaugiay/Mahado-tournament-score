import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(frontendRoot, relPath), 'utf8');
}

describe('SPEC §1 & §3: Core responsive, theme, and viewport baseline invariants (R1–R5)', () => {
  it('declares mobile viewport meta and preserves Light/Dark/System theme tokens in main.css', () => {
    const nuxtConfig = readFrontend('nuxt.config.ts');
    const mainCss = readFrontend('assets/css/main.css');

    assert.match(nuxtConfig, /name:\s*'viewport'[\s\S]*width=device-width,\s*initial-scale=1/);
    assert.match(nuxtConfig, /mahado-color-mode/);

    for (const token of [
      '--bg-base:',
      '--bg-sidebar:',
      '--bg-surface:',
      '--bg-elevated:',
      '--border-line:',
      '--accent:',
      '--gold:',
      '--win:',
      '--draw:',
      '--loss:',
    ]) {
      assert.ok(mainCss.includes(token), `main.css must preserve theme token ${token}`);
    }
    assert.match(mainCss, /\.dark\s*\{/);
  });

  it('uses overflow-x: clip on html/body (preserving sticky) and scopes scrollbar-gutter: stable to md+', () => {
    const mainCss = readFrontend('assets/css/main.css');

    assert.match(mainCss, /html\s*\{[\s\S]*?overflow-x:\s*clip;/);
    assert.match(mainCss, /body\s*\{[\s\S]*?overflow-x:\s*clip;/);
    assert.doesNotMatch(mainCss, /html\s*\{[^}]*overflow-x:\s*hidden/);
    assert.match(
      mainCss,
      /@media\s*\(\s*min-width:\s*768px\s*\)\s*\{\s*html\s*\{\s*scrollbar-gutter:\s*stable;\s*\}\s*\}/
    );
    assert.match(mainCss, /\.mahado-display-title\s*\{[\s\S]*?break-words/);
  });

  it('contains all R1–R4 UI surface files', () => {
    const expectedFiles = [
      'layouts/default.vue',
      'components/Navbar.vue',
      'components/SidebarNav.vue',
      'components/ThemeToggle.vue',
      'pages/calendar.vue',
      'components/calendar/CalendarStats.vue',
      'components/calendar/CalendarToolbar.vue',
      'components/calendar/CalendarGrid.vue',
      'components/calendar/CalendarDayPanel.vue',
      'components/calendar/TournamentScheduleModal.vue',
      'components/calendar/ScheduleExportModal.vue',
      'components/calendar/ScheduleImportModal.vue',
      'pages/leaderboard.vue',
      'components/LeaderboardTable.vue',
      'components/LeaderboardImportModal.vue',
      'components/SeasonSelector.vue',
      'pages/tournaments/index.vue',
      'components/TournamentRowCard.vue',
      'pages/tournaments/[id].vue',
      'pages/players/[id].vue',
      'pages/admin/login.vue',
      'pages/admin/index.vue',
      'components/ScoreMatrix.vue',
      'components/AdminInvitePanel.vue',
      'components/FormatManagerModal.vue',
    ];

    for (const rel of expectedFiles) {
      assert.equal(
        fs.existsSync(path.join(frontendRoot, rel)),
        true,
        `missing expected UI file ${rel}`
      );
    }
  });
});

describe('SPEC §4 R1: Navigation & Layout mobile containment and desktop preservation', () => {
  it('Navbar.vue prevents 320px right-edge clipping with shrinkable brand, compact mobile Mục lục, and wrapping mobile nav', () => {
    const navbar = readFrontend('components/Navbar.vue');

    assert.match(navbar, /<NuxtLink to="\/calendar" class="flex min-w-0 shrink items-center/);
    assert.match(navbar, /<span class="truncate[\s\S]*?Mahado Score/);
    assert.match(navbar, /<span class="hidden min-\[400px\]:inline">Mục lục<\/span>/);
    assert.match(navbar, /<nav[\s\S]*?flex flex-wrap items-center gap-1 overflow-x-auto[\s\S]*?md:hidden/);
    assert.match(navbar, /<nav class="ml-3 hidden items-center gap-1 md:flex"/);
  });

  it('SidebarNav.vue & layouts/default.vue constrain width, wrap mobile drawer pills, and auto-collapse once on < lg', () => {
    const sidebar = readFrontend('components/SidebarNav.vue');
    const layout = readFrontend('layouts/default.vue');

    assert.match(sidebar, /<div class="min-w-0 flex-1">\s*<SeasonSelector/);
    assert.match(sidebar, /<div class="flex flex-wrap gap-1\.5">/);
    assert.match(sidebar, /lg:sticky lg:top-14[\s\S]*?lg:w-\[272px\]/);

    assert.match(layout, /<main class="min-w-0 flex-1">/);
    assert.match(layout, /<div class="min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">/);
    assert.match(layout, /mahado-sidebar-mobile-init/);
    assert.match(layout, /if \(window\.innerWidth < 1024\)\s*\{\s*sidebar\.close\(\);/);
  });
});

describe('SPEC §4 R2: Calendar mobile layout, modals, and toast containment', () => {
  it('FormatIcon.vue supports xxs size (14x14px) and 2-char fallback label for 320px mobile cells', () => {
    const icon = readFrontend('components/FormatIcon.vue');

    assert.match(icon, /size\?:\s*'xxs'\s*\|\s*'xs'\s*\|\s*'sm'\s*\|\s*'md'\s*\|\s*'lg'/);
    assert.match(icon, /case 'xxs':\s*return 'h-3\.5 w-3\.5';/);
    assert.match(
      icon,
      /case 'xxs':\s*return 'h-3\.5 w-3\.5 overflow-hidden px-0 text-\[7\.5px\] leading-none';/
    );
    assert.match(icon, /size === 'xxs' \? shortLabel\.slice\(0,\s*2\) : shortLabel/);
  });

  it('CalendarGrid.vue renders native phone-style mobile tiles and format icons on < md while preserving md+ desktop cards & contrast', () => {
    const grid = readFrontend('components/calendar/CalendarGrid.vue');

    // Outer container & borderless mobile weekday header (T2..CN with Sunday rose accent on < md and md:dark:text-accent/80)
    assert.match(grid, /min-w-0 rounded-xl border border-line bg-surface p-2 sm:p-3\.5 md:p-4/);
    assert.match(grid, /WEEKDAY_LABELS = \['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'\]/);
    assert.match(grid, /mb-1\.5 grid grid-cols-7 gap-1 sm:mb-2 sm:gap-1\.5/);
    assert.match(grid, /md:rounded-md md:bg-base\/75 md:py-1\.5 md:text-xs/);
    assert.match(
      grid,
      /label === 'CN'[\s\S]*?'text-rose-600 dark:text-rose-400 md:text-accent\/80 md:dark:text-accent\/80'/
    );

    // Uniform top-aligned rounded tiles on < md with md+ stretch/between layout
    assert.match(
      grid,
      /min-h-\[56px\][\s\S]*?flex-col items-center justify-start rounded-lg border[\s\S]*?md:min-h-\[114px\] md:items-stretch md:justify-between/
    );

    // Static rounded-md Today/day number pill + md+ reset
    assert.match(
      grid,
      /inline-flex h-\[22px\] min-w-\[22px\] items-center justify-center rounded-md[\s\S]*?md:rounded-none md:bg-transparent/
    );

    // dayBadgeClasses: mobile bg-accent Today pill, Sunday rose accent, and desktop md:text-accent & md:dark:text-accent contrast safety
    assert.match(
      grid,
      /function dayBadgeClasses[\s\S]*?bg-accent text-white font-bold dark:text-zinc-950 md:bg-transparent md:text-accent md:dark:text-accent/
    );
    assert.match(
      grid,
      /function dayBadgeClasses[\s\S]*?text-rose-600 dark:text-rose-400/
    );

    // cellClasses: selected border-accent bg-accent/10, mobile border-transparent, dimmed adjacent-month days preserving Today opacity-100, no invalid border-line/ tokens
    assert.match(grid, /function cellClasses[\s\S]*?border-accent bg-accent\/10/);
    assert.match(grid, /function cellClasses[\s\S]*?border-transparent/);
    assert.match(grid, /function cellClasses[\s\S]*?md:border-accent/);
    assert.match(grid, /function cellClasses[\s\S]*?md:border-line/);
    assert.match(
      grid,
      /function cellClasses[\s\S]*?if \(!cell\.isCurrentMonth\)\s*\{\s*return cell\.isToday\s*\?[\s\S]*?opacity-100[\s\S]*?:\s*[^;]*opacity-40/
    );
    assert.doesNotMatch(grid, /border-line(?:-strong)?\//);

    // Mobile (< md) FormatIcon xxs strip + +N overflow & completed-only muting (no generic tier dots or tier legend)
    assert.match(
      grid,
      /mt-1\.5 flex h-4 w-full max-w-full items-center justify-center gap-0\.5 overflow-hidden md:hidden/
    );
    assert.match(grid, /'opacity-45': isCompletedOnlyDay\(cell\.dateKey\)/);
    assert.match(grid, /getSortedDayItems\(cell\.dateKey\)\.length <= 2[\s\S]*?<FormatIcon[\s\S]*?size="xxs"/);
    assert.match(grid, /\+\{\{\s*getSortedDayItems\(cell\.dateKey\)\.length - 1\s*\}\}/);
    assert.doesNotMatch(grid, /tierDotClass/);
    assert.doesNotMatch(grid, /Weekly[\s\S]*Monthly[\s\S]*Major[\s\S]*Fun/);

    // Desktop md+ preservation
    assert.match(grid, /hidden items-center gap-1 md:flex/);
    assert.match(grid, /hidden flex-1 space-y-1\.5 md:block/);
    assert.match(grid, /<FormatIcon :format="item\.format" size="xs" \/>/);
    assert.match(grid, /Hôm nay/);
  });

  it('CalendarToolbar.vue, CalendarStats.vue, and CalendarDayPanel.vue enforce min-w-0, native mobile day header, 320px single-row month nav, and comfortable touch targets', () => {
    const toolbar = readFrontend('components/calendar/CalendarToolbar.vue');
    const stats = readFrontend('components/calendar/CalendarStats.vue');
    const panel = readFrontend('components/calendar/CalendarDayPanel.vue');

    assert.match(toolbar, /flex min-w-0 flex-col gap-2\.5/);
    assert.match(toolbar, /flex w-full min-w-0 flex-nowrap items-center justify-between/);
    assert.match(toolbar, /min-w-0 flex-1 truncate/);
    assert.match(toolbar, /<div v-if="isAdmin" class="flex flex-wrap items-center gap-2">/);

    assert.match(stats, /min-w-0/);
    assert.match(stats, /text-\[10px\] font-bold uppercase[\s\S]*?sm:text-xs/);

    assert.match(panel, /<aside[\s\S]*?min-w-0/);
    assert.match(
      panel,
      /<div class="md:hidden">[\s\S]*?mobileDateParts\.day[\s\S]*?mobileDateParts\.weekday[\s\S]*?mobileDateParts\.monthYear/
    );
    assert.match(panel, /<div class="hidden md:block">[\s\S]*?CHI TIẾT NGÀY/);
    assert.match(panel, /break-words/);
    assert.match(panel, /whitespace-normal/);
    assert.match(panel, /text-center/);
    assert.match(panel, /mahado-action-icon h-8 w-8 sm:h-auto sm:w-auto/);
    assert.match(panel, /mahado-action-icon-danger h-8 w-8 sm:h-auto sm:w-auto/);
  });

  it('Calendar modals use max-h-[92dvh], responsive footer stacking, and bounded preview table; calendar toast uses inset-x-3', () => {
    const calendarPage = readFrontend('pages/calendar.vue');
    const schedModal = readFrontend('components/calendar/TournamentScheduleModal.vue');
    const exportModal = readFrontend('components/calendar/ScheduleExportModal.vue');
    const importModal = readFrontend('components/calendar/ScheduleImportModal.vue');

    assert.match(calendarPage, /fixed inset-x-3 bottom-4 z-50[\s\S]*?sm:inset-x-auto sm:bottom-5 sm:right-5/);

    for (const [name, src] of [
      ['TournamentScheduleModal.vue', schedModal],
      ['ScheduleExportModal.vue', exportModal],
      ['ScheduleImportModal.vue', importModal],
    ] as const) {
      assert.match(src, /max-h-\[92dvh\]/, `${name} must bound modal height to 92dvh`);
      assert.match(src, /p-2\.5 sm:p-4/, `${name} must use compact mobile backdrop padding`);
    }

    assert.match(importModal, /overflow-auto/);
    assert.match(importModal, /min-w-\[540px\]/);
  });
});

describe('SPEC §4 R3: Public pages mobile cards/tables & SeasonSelector containment', () => {
  it('SeasonSelector.vue, pages/leaderboard.vue, LeaderboardTable.vue, and LeaderboardImportModal.vue support 320px viewports and preserve desktop table', () => {
    const selector = readFrontend('components/SeasonSelector.vue');
    const lbPage = readFrontend('pages/leaderboard.vue');
    const lbTable = readFrontend('components/LeaderboardTable.vue');
    const lbImport = readFrontend('components/LeaderboardImportModal.vue');

    assert.match(selector, /relative min-w-0 w-full/);
    assert.match(selector, /min-w-0 max-w-full[\s\S]*?truncate/);

    assert.match(lbPage, /flex max-w-full flex-wrap items-center gap-1/);
    assert.match(lbPage, /left-0[\s\S]*?sm:left-auto sm:right-0/);

    assert.match(lbTable, /sm:hidden/);
    assert.match(lbTable, /hidden overflow-x-auto sm:block/);

    assert.match(lbImport, /max-h-\[92dvh\]/);
    assert.match(lbImport, /min-w-\[480px\]/);
    assert.match(lbImport, /id="import-lb-season"[\s\S]*?min-w-0[\s\S]*?truncate/);
  });

  it('tournaments list, row card, tournament detail, and player profile prevent overflow on 320px', () => {
    const tournamentsPage = readFrontend('pages/tournaments/index.vue');
    const rowCard = readFrontend('components/TournamentRowCard.vue');
    const detailPage = readFrontend('pages/tournaments/[id].vue');
    const playerPage = readFrontend('pages/players/[id].vue');

    assert.match(tournamentsPage, /max-w-full flex-wrap items-center/);
    assert.match(rowCard, /\bp-3\.5\b[\s\S]*?\bsm:p-5\b/);
    assert.match(detailPage, /grid w-full grid-cols-1[\s\S]*?min-\[380px\]:grid-cols-2/);

    assert.match(playerPage, /max-w-full flex-wrap items-center/);
    assert.match(playerPage, /<div class="overflow-x-auto">\s*<table class="w-full text-sm">/);
    assert.match(playerPage, /\[overflow-wrap:anywhere\]/);
  });
});

describe('SPEC §4 R4: Admin pages, ScoreMatrix, AdminInvitePanel & FormatManagerModal', () => {
  it('ScoreMatrix.vue renders mobile cards (< sm / < md) and preserves desktop sticky tables (>= sm / >= md)', () => {
    const matrix = readFrontend('components/ScoreMatrix.vue');

    // Read-only mobile cards + desktop table
    assert.match(matrix, /divide-y divide-line sm:hidden/);
    assert.match(matrix, /hidden overflow-x-auto sm:block/);

    // Editable single-round & all-round mobile cards + desktop tables
    assert.match(matrix, /divide-y divide-line md:hidden/);
    assert.match(matrix, /hidden overflow-x-auto md:block/);
  });

  it('pages/admin/index.vue, pages/admin/login.vue, AdminInvitePanel.vue, and FormatManagerModal.vue enforce mobile containment', () => {
    const adminPage = readFrontend('pages/admin/index.vue');
    const loginPage = readFrontend('pages/admin/login.vue');
    const invitePanel = readFrontend('components/AdminInvitePanel.vue');
    const formatModal = readFrontend('components/FormatManagerModal.vue');

    assert.match(adminPage, /fixed inset-x-3 bottom-4 z-50[\s\S]*?sm:inset-x-auto sm:bottom-5 sm:right-5/);
    assert.match(adminPage, /min-w-0[\s\S]*?max-w-full[\s\S]*?truncate/);
    assert.match(adminPage, /v-model="tournamentForm\.season"[\s\S]*?min-w-0[\s\S]*?truncate/);
    assert.match(adminPage, /v-model="tournamentForm\.tier"[^>]*min-w-0[^>]*truncate/);
    assert.match(loginPage, /py-6 sm:py-20/);
    assert.match(invitePanel, /break-all/);
    assert.match(formatModal, /max-h-\[92dvh\]/);
    assert.match(formatModal, /min-w-0/);
    assert.match(formatModal, /shrink-0/);
  });
});
