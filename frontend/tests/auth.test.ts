import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getVisibleAdminTabs, isTournamentAdmin } from '../utils/auth.ts';
import type { AuthUser } from '../types/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, '..');

describe('isTournamentAdmin', () => {
  const cases: Array<{
    label: string;
    user: AuthUser | null | undefined;
    expected: boolean;
  }> = [
    {
      label: 'returns true for active user with tournament_admin role',
      user: {
        id: 1,
        username: 'admin',
        email: 'admin@mahado.local',
        blocked: false,
        role: { id: 3, name: 'Tournament Admin', type: 'tournament_admin' },
      },
      expected: true,
    },
    {
      label: 'returns true when blocked is omitted (undefined) and role is tournament_admin',
      user: {
        id: 2,
        username: 'admin2',
        email: 'admin2@mahado.local',
        role: { id: 3, name: 'Tournament Admin', type: '  TOURNAMENT_ADMIN  ' },
      },
      expected: true,
    },
    {
      label: 'returns false for blocked tournament_admin user',
      user: {
        id: 3,
        username: 'blocked_admin',
        email: 'blocked@mahado.local',
        blocked: true,
        role: { id: 3, name: 'Tournament Admin', type: 'tournament_admin' },
      },
      expected: false,
    },
    {
      label: 'returns false for authenticated non-admin role',
      user: {
        id: 4,
        username: 'member',
        email: 'member@mahado.local',
        blocked: false,
        role: { id: 2, name: 'Authenticated', type: 'authenticated' },
      },
      expected: false,
    },
    {
      label: 'returns false for public role',
      user: {
        id: 5,
        username: 'guest',
        email: 'guest@mahado.local',
        blocked: false,
        role: { id: 1, name: 'Public', type: 'public' },
      },
      expected: false,
    },
    {
      label: 'returns false when role is missing',
      user: {
        id: 6,
        username: 'norole',
        email: 'norole@mahado.local',
        blocked: false,
      },
      expected: false,
    },
    {
      label: 'returns false for null',
      user: null,
      expected: false,
    },
    {
      label: 'returns false for undefined',
      user: undefined,
      expected: false,
    },
  ];

  for (const tc of cases) {
    it(tc.label, () => {
      assert.equal(isTournamentAdmin(tc.user), tc.expected);
    });
  }
});

describe('getVisibleAdminTabs', () => {
  const expectedStandardKeys = ['seasons', 'tournaments', 'scores', 'players'];

  it('excludes the admins tab when isAdmin is false and preserves the 4 standard tabs', () => {
    const tabs = getVisibleAdminTabs(false);
    assert.deepEqual(
      tabs.map((t) => t.key),
      expectedStandardKeys
    );
    assert.equal(
      tabs.some((t) => t.key === 'admins'),
      false
    );
  });

  it('includes the admins tab only when isAdmin is true and preserves the 4 standard tabs', () => {
    const tabs = getVisibleAdminTabs(true);
    assert.deepEqual(
      tabs.map((t) => t.key),
      [...expectedStandardKeys, 'admins']
    );
    const adminsTab = tabs.find((t) => t.key === 'admins');
    assert.equal(adminsTab?.label, 'Quản trị viên');
  });
});

describe('SPEC §6.4: Frontend auth hydration, tab gating & invite panel contracts', () => {
  it('stores/auth.ts hydrates role on login via fetchMe(), supports rememberMe persistence, and clears session if fetchMe() returns null', () => {
    const storeSource = fs.readFileSync(path.join(frontendRoot, 'stores/auth.ts'), 'utf8');
    const loginSource = fs.readFileSync(path.join(frontendRoot, 'pages/admin/login.vue'), 'utf8');
    assert.match(storeSource, /isTournamentAdmin\(userCookie\.value\)/);
    assert.match(storeSource, /\/api\/users\/me\?populate=role/);
    assert.match(storeSource, /const me = await fetchMe\(\);[\s\S]*if \(!me\)\s*\{[\s\S]*clearSession\(\);[\s\S]*throw new Error/);
    assert.match(storeSource, /REMEMBER_MAX_AGE = 60 \* 60 \* 24 \* 30/);
    assert.match(storeSource, /SAVED_IDENTIFIER_KEY/);
    assert.match(loginSource, /Ghi nhớ đăng nhập/);
    assert.match(loginSource, /rememberMe\.value/);
  });

  it('plugins/auth.ts and middleware/auth.ts refresh /me when user.role is missing', () => {
    const pluginSource = fs.readFileSync(path.join(frontendRoot, 'plugins/auth.ts'), 'utf8');
    const middlewareSource = fs.readFileSync(path.join(frontendRoot, 'middleware/auth.ts'), 'utf8');
    assert.match(pluginSource, /!auth\.verifiedSession \|\| !auth\.user\?\.role/);
    assert.match(middlewareSource, /!auth\.verifiedSession \|\| !auth\.user\?\.role/);
  });

  it('pages/admin/index.vue gates the admins tab and AdminInvitePanel behind auth.isAdmin', () => {
    const adminPageSource = fs.readFileSync(path.join(frontendRoot, 'pages/admin/index.vue'), 'utf8');
    assert.match(adminPageSource, /getVisibleAdminTabs\(auth\.isAdmin\)/);
    assert.match(adminPageSource, /if \(!isAdmin && activeTab\.value === 'admins'\)/);
    assert.match(adminPageSource, /v-if="auth\.isAdmin && activeTab === 'admins'"/);
    assert.match(adminPageSource, /<AdminInvitePanel/);
  });

  it('AdminInvitePanel.vue renders blocked status and created-account credentials banner', () => {
    const panelSource = fs.readFileSync(
      path.join(frontendRoot, 'components/AdminInvitePanel.vue'),
      'utf8'
    );
    assert.match(panelSource, /v-if="createdCredential"/);
    assert.match(panelSource, /createdCredential\.username/);
    assert.match(panelSource, /createdCredential\.email/);
    assert.match(panelSource, /createdCredential\.defaultPassword/);
    assert.match(panelSource, /Bị khóa/);
    assert.match(panelSource, /:disabled="u\.blocked \|\| Boolean\(invitingKey\)"/);
    assert.match(panelSource, /:disabled="Boolean\(p\.linkedUser\?\.blocked\) \|\| Boolean\(invitingKey\)"/);
  });
});
