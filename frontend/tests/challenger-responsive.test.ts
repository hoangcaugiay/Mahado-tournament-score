import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as Vue from 'vue';
import { renderToString } from 'vue/server-renderer';
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc';
import ts from 'typescript';
import * as calendarUtils from '../utils/calendar.ts';
import * as formatUtils from '../utils/format.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

function readFrontend(relPath: string): string {
  return fs.readFileSync(path.join(frontendRoot, relPath), 'utf8');
}

function loadCalendarDayPanelSfc() {
  const fullPath = path.join(frontendRoot, 'components/calendar/CalendarDayPanel.vue');
  const src = fs.readFileSync(fullPath, 'utf8');
  const { descriptor } = parse(src, { filename: fullPath });
  const id = 'CalendarDayPanel_test';
  const compiledScript = compileScript(descriptor, { id, inlineTemplate: false });

  const scriptBody = compiledScript.content
    .replace(/import\s+\{([^}]+)\}\s+from\s+['"]vue['"];?/g, (_, names: string) => {
      const mapped = names
        .split(',')
        .map((n) => n.trim().replace(/\s+as\s+/g, ': '))
        .join(', ');
      return `const { ${mapped} } = Vue;`;
    })
    .replace(/import\s+(?:type\s+)?[\s\S]*?\s+from\s+['"][^'"]+['"];?/g, '');

  const jsScript = ts.transpileModule(scriptBody, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;

  const tpl = compileTemplate({
    source: descriptor.template!.content,
    filename: fullPath,
    id,
    compilerOptions: { bindingMetadata: compiledScript.bindings },
  });

  const renderJs = tpl.code.replace(
    /import\s+\{([^}]+)\}\s+from\s+['"]vue['"];?/g,
    (_, names: string) => {
      const mapped = names
        .split(',')
        .map((n) => n.trim().replace(/\s+as\s+/g, ': '))
        .join(', ');
      return `const { ${mapped} } = Vue;`;
    }
  );

  const iconStub = (name: string) =>
    Vue.defineComponent({
      name,
      render() {
        return Vue.h('svg');
      },
    });

  const scope = {
    Vue,
    computed: Vue.computed,
    ...calendarUtils,
    ...formatUtils,
    ArrowRight: iconStub('ArrowRight'),
    CalendarX2: iconStub('CalendarX2'),
    Clock: iconStub('Clock'),
    ExternalLink: iconStub('ExternalLink'),
    Pencil: iconStub('Pencil'),
    Plus: iconStub('Plus'),
    Swords: iconStub('Swords'),
    Trash2: iconStub('Trash2'),
    Users: iconStub('Users'),
  };

  const comp = new Function(
    ...Object.keys(scope),
    jsScript.replace(/export default/, 'return ')
  )(...Object.values(scope));

  comp.render = new Function(
    'Vue',
    renderJs.replace(/export function render/, 'return function render')
  )(Vue);

  comp.components = {
    NuxtLink: Vue.defineComponent({
      props: ['to'],
      render() {
        return Vue.h('a', { href: this.to }, this.$slots.default?.());
      },
    }),
    FormatBadge: Vue.defineComponent({ render() { return Vue.h('span'); } }),
    StatusBadge: Vue.defineComponent({ render() { return Vue.h('span'); } }),
  };

  return comp;
}

describe('Gate 2 Empirical Challenger: 320px–640px & unbroken-string regressions', () => {
  it('pages/tournaments/[id].vue: long unbroken tournament h1 wraps cleanly inside flex container instead of clipping', () => {
    const src = readFrontend('pages/tournaments/[id].vue');
    const h1Line = src.match(/<h1[^>]*>[\s\S]*?<\/h1>/)?.[0] || '';
    assert.ok(h1Line, 'h1 must exist');
    const hasFlexSafeWrap =
      /min-w-0/.test(h1Line) &&
      (/\[overflow-wrap:anywhere\]/.test(h1Line) || /break-all/.test(h1Line));
    assert.equal(
      hasFlexSafeWrap,
      true,
      'h1 inside flex-wrap must include min-w-0 and [overflow-wrap:anywhere] (or break-all) so unbroken titles wrap instead of clipping'
    );
  });

  it('pages/tournaments/[id].vue: view mode switcher tabs do not truncate labels at 320px', () => {
    const src = readFrontend('pages/tournaments/[id].vue');
    const switcherMatch = src.match(
      /<div class="grid w-full grid-cols-2[\s\S]*?Kết quả vòng đấu[\s\S]*?Bảng xếp hạng giải[\s\S]*?<\/div>/
    );
    if (switcherMatch) {
      assert.doesNotMatch(
        switcherMatch[0],
        /<span class="truncate">/,
        '320px 2-column switcher cannot fit "Kết quả vòng đấu" / "Bảng xếp hạng giải" with truncate (85px < 105px); use min-[380px]:grid-cols-2 or allow wrapping'
      );
    }
  });

  it('pages/admin/index.vue: unbroken season/tournament names, active-season banner, and toast wrap inside flex containers', () => {
    const src = readFrontend('pages/admin/index.vue');

    assert.match(
      src,
      /<span class="[^"]*min-w-0[^"]*break-words[^"]*">\{\{ toast\.message \}\}<\/span>/,
      'Floating toast message span must include min-w-0 and wrapping'
    );

    const seasonTitleSpan = src.match(/<span[^>]*>\{\{\s*s\.name\s*\}\}<\/span>/)?.[0] || '';
    assert.ok(
      /min-w-0/.test(seasonTitleSpan) &&
        (/\[overflow-wrap:anywhere\]/.test(seasonTitleSpan) || /break-all/.test(seasonTitleSpan)),
      'Season title span inside flex-wrap must include min-w-0 and [overflow-wrap:anywhere] (or break-all)'
    );

    const tourneyTitleSpan = src.match(/<span[^>]*>\{\{\s*t\.name\s*\}\}<\/span>/)?.[0] || '';
    assert.ok(
      /min-w-0/.test(tourneyTitleSpan) &&
        (/\[overflow-wrap:anywhere\]/.test(tourneyTitleSpan) || /break-all/.test(tourneyTitleSpan)),
      'Tournament title span inside flex-wrap must include min-w-0 and [overflow-wrap:anywhere] (or break-all)'
    );

    const activeBanner = src.match(/Đang diễn ra:[\s\S]{0,120}activeSeason\.name/)?.[0] || '';
    const activeBannerWrapper = src.match(/v-if="activeSeason"[\s\S]{0,260}Đang diễn ra:/)?.[0] || '';
    assert.ok(activeBanner, 'activeSeason banner must exist');
    assert.match(
      activeBannerWrapper,
      /min-w-0/,
      'activeSeason banner text span must include min-w-0 to prevent overflowing card width on unbroken season names'
    );
  });

  it('components/TournamentRowCard.vue: 3-column stat bar does not truncate labels/values at 320px', () => {
    const src = readFrontend('components/TournamentRowCard.vue');
    const statBar = src.match(/<div class="grid grid-cols-3 divide-x[\s\S]*?<\/div>\s*<!-- Bottom:/)?.[0] || '';
    if (statBar) {
      assert.doesNotMatch(
        statBar,
        /grid-cols-3[\s\S]*<span class="truncate">Người chơi<\/span>/,
        'At 320px, grid-cols-3 with truncate cuts off "NGƯỜI CHƠI", "VÒNG ĐẤU", "TỔNG ĐIỂM", and "Tùy số người"; allow wrap or stack below 360px/375px'
      );
    }
  });

  it('components/Navbar.vue: brand text does not truncate at 320px', () => {
    const src = readFrontend('components/Navbar.vue');
    assert.doesNotMatch(
      src,
      /<span class="truncate text-\[13px\] font-bold tracking-tight text-ink min-\[380px\]:text-sm/,
      'At 320px, "Mahado Score" at 13px with px-2.5 overflows 87px by 4px and truncates to "Mahado Scor..."; reduce mobile font/spacing below 360px'
    );
  });

  it('components/calendar/ScheduleExportModal.vue: month pill labels do not truncate at 320px', () => {
    const src = readFrontend('components/calendar/ScheduleExportModal.vue');
    assert.doesNotMatch(
      src,
      /<div v-else class="grid grid-cols-2 gap-2 sm:grid-cols-3">[\s\S]*?<span class="min-w-0 truncate tabular-nums">\{\{\s*opt\.label\s*\}\}<\/span>/,
      'At 320px, grid-cols-2 with px-2.5 truncates "Tháng 12/2026" (92px > 75px); stack to grid-cols-1 below 360px or tighten/allow wrap'
    );
  });
});

describe('Gate 2 Mobile Calendar Challenge: CalendarDayPanel.vue mobileDateParts fallback', () => {
  it('falls back to raw dateKey without fabricating Tháng MM/YYYY when dateKey is an invalid calendar date (e.g. 2026-02-30, 2026-13-01)', async () => {
    const CalendarDayPanel = loadCalendarDayPanelSfc();

    const renderMobileHeader = async (dateKey: string) => {
      const html = await renderToString(
        Vue.createSSRApp({
          render() {
            return Vue.h(CalendarDayPanel, {
              dateKey,
              todayKey: '2026-12-29',
              tournaments: [],
              isAdmin: false,
            });
          },
        })
      );
      const mobileBlock = html.match(/<div class="md:hidden">([\s\S]*?)<\/div>\s*<!-- Desktop/)?.[1] || html;
      return mobileBlock.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const validSingleDigit = await renderMobileHeader('2026-12-06');
    assert.match(validSingleDigit, /^6 Chủ Nhật Tháng 12\/2026 · Không có giải đấu$/);

    const validDoubleDigit = await renderMobileHeader('2026-12-29');
    assert.match(validDoubleDigit, /^29 Thứ Ba Tháng 12\/2026 · Không có giải đấu · Hôm nay$/);

    for (const invalidDate of ['2026-02-30', '2026-13-01', '2026-00-15']) {
      const rendered = await renderMobileHeader(invalidDate);
      assert.doesNotMatch(
        rendered,
        /Tháng \d{2}\/\d{4}/,
        `Invalid dateKey "${invalidDate}" must not fabricate "Tháng MM/YYYY" in mobile header (got "${rendered}")`
      );
      assert.match(
        rendered,
        new RegExp(`^${invalidDate} Không có giải đấu$`),
        `Invalid dateKey "${invalidDate}" should fall back to raw dateKey like desktop header`
      );
    }
  });
});
