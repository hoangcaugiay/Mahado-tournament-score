/// <reference types="@strapi/strapi" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  ADMIN_ALLOWED_ACTIONS,
  PUBLIC_ALLOWED_ACTIONS,
  TOURNAMENT_ADMIN_ONLY_ACTIONS,
  configureRolesAndPermissions,
} from '../src/index';
import adminInviteController from '../src/api/admin-invite/controllers/admin-invite';
import {
  AdminInviteError,
  assertTournamentAdmin,
  buildUniqueEmail,
  buildUniqueUsername,
  findMatchedUserForPlayer,
  getAdminInviteCandidates,
  inviteAdminTarget,
  isActiveTournamentAdminUser,
  isTournamentAdminRole,
  resolveDefaultInvitePassword,
} from '../src/utils/admin-invite';

interface MockRole {
  id: number;
  name: string;
  description?: string;
  type: string;
}

interface MockPermission {
  id: number;
  action: string;
  role: number;
}

interface MockUser {
  id: number;
  documentId: string;
  username: string;
  email: string;
  password: string;
  resetPasswordToken?: string | null;
  confirmationToken?: string | null;
  provider: string;
  confirmed: boolean;
  blocked: boolean;
  role: MockRole | null;
}

interface MockPlayer {
  id: number;
  documentId: string;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
  avatar: { url: string } | null;
  user: { id: number; documentId: string } | number | string | null;
}

function createMockStrapi(seed?: {
  roles?: MockRole[];
  permissions?: Array<{ id?: number; action: string; role: number }>;
  users?: Array<
    Partial<MockUser> & {
      username: string;
      email?: string;
      roleType?: string | null;
    }
  >;
  players?: Array<
    Partial<MockPlayer> & {
      name: string;
      userId?: number | null;
    }
  >;
  allowRegister?: boolean;
  failOnPlayerLinkUpdate?: boolean;
}) {
  const roles: MockRole[] = seed?.roles
    ? seed.roles.map((r) => ({ ...r }))
    : [
        { id: 1, name: 'Public', type: 'public' },
        { id: 2, name: 'Authenticated', type: 'authenticated' },
        { id: 3, name: 'Tournament Admin', type: 'tournament_admin' },
      ];

  let nextRoleId = Math.max(0, ...roles.map((r) => r.id)) + 1;
  let nextPermId = 1;
  const permissions: MockPermission[] = (seed?.permissions ?? []).map((p) => {
    const id = p.id ?? nextPermId++;
    if (id >= nextPermId) nextPermId = id + 1;
    return { id, action: p.action, role: p.role };
  });

  let nextUserId = 1;
  const users: MockUser[] = (seed?.users ?? []).map((u) => {
    const id = u.id ?? nextUserId++;
    if (id >= nextUserId) nextUserId = id + 1;
    const role =
      u.role !== undefined
        ? u.role
        : u.roleType !== undefined
          ? u.roleType === null
            ? null
            : roles.find((r) => r.type === u.roleType) ?? null
          : roles.find((r) => r.type === 'authenticated') ?? null;

    return {
      id,
      documentId: u.documentId ?? `user-doc-${id}`,
      username: u.username,
      email: u.email ?? `${u.username.toLowerCase().replace(/\s+/g, '.')}@example.com`,
      password: u.password ?? 'hashed-existing-password',
      resetPasswordToken: u.resetPasswordToken ?? 'secret-reset-token',
      confirmationToken: u.confirmationToken ?? 'secret-confirm-token',
      provider: u.provider ?? 'local',
      confirmed: u.confirmed ?? true,
      blocked: u.blocked ?? false,
      role: role ? { ...role } : null,
    };
  });

  let nextPlayerId = 1;
  const players: MockPlayer[] = (seed?.players ?? []).map((p) => {
    const id = p.id ?? nextPlayerId++;
    if (id >= nextPlayerId) nextPlayerId = id + 1;
    let userRel: MockPlayer['user'] = p.user ?? null;
    if (p.userId != null) {
      const matched = users.find((u) => u.id === p.userId);
      userRel = matched ? { id: matched.id, documentId: matched.documentId } : null;
    }
    return {
      id,
      documentId: p.documentId ?? `player-doc-${id}`,
      name: p.name,
      nickname: p.nickname ?? null,
      challonge_username: p.challonge_username ?? null,
      avatar: p.avatar ?? null,
      user: userRel,
    };
  });

  const storeData: Record<string, any> = {
    advanced: {
      allow_register: seed?.allowRegister ?? true,
      email_confirmation: false,
      unique_email: true,
      default_role: 'authenticated',
    },
  };

  const calls = {
    userAdd: [] as Array<Record<string, any>>,
    userEdit: [] as Array<{ id: number; data: Record<string, any> }>,
    userRemove: [] as Array<any>,
    playerUpdate: [] as Array<{ documentId: string; data: Record<string, any> }>,
    userFindMany: [] as Array<{ start?: number; limit?: number }>,
    playerFindMany: [] as Array<{ start?: number; limit?: number }>,
  };

  function resolveUserRow(u: MockUser, populate?: any): any {
    const cloned: any = { ...u };
    if (!populate || (Array.isArray(populate) && !populate.includes('role'))) {
      // Keep role when populate is omitted for simplicity unless explicitly excluded
    }
    cloned.role = u.role ? { ...u.role } : null;
    return cloned;
  }

  function resolvePlayerRow(p: MockPlayer): any {
    let linkedUser: any = null;
    if (p.user && typeof p.user === 'object') {
      const found = users.find((u) => u.id === (p.user as any).id);
      linkedUser = found ? { id: found.id, documentId: found.documentId } : null;
    }
    return {
      ...p,
      avatar: p.avatar ? { ...p.avatar } : null,
      user: linkedUser,
    };
  }

  const strapi: any = {
    query(uid: string) {
      if (uid === 'plugin::users-permissions.role') {
        return {
          async findOne({ where }: { where: Partial<MockRole> }) {
            const found = roles.find((r) => {
              if (where.id !== undefined && r.id !== where.id) return false;
              if (where.type !== undefined && r.type !== where.type) return false;
              return true;
            });
            return found ? { ...found } : null;
          },
          async create({ data }: { data: Omit<MockRole, 'id'> }) {
            const created: MockRole = { id: nextRoleId++, ...data };
            roles.push(created);
            return { ...created };
          },
        };
      }

      if (uid === 'plugin::users-permissions.permission') {
        return {
          async findOne({ where }: { where: Partial<MockPermission> }) {
            const found = permissions.find(
              (p) => p.role === where.role && p.action === where.action
            );
            return found ? { ...found } : null;
          },
          async create({ data }: { data: { action: string; role: number } }) {
            const created: MockPermission = {
              id: nextPermId++,
              action: data.action,
              role: data.role,
            };
            permissions.push(created);
            return { ...created };
          },
          async delete({ where }: { where: { id: number } }) {
            const idx = permissions.findIndex((p) => p.id === where.id);
            if (idx >= 0) {
              const [removed] = permissions.splice(idx, 1);
              return removed;
            }
            return null;
          },
        };
      }

      if (uid === 'plugin::users-permissions.user') {
        return {
          async findOne({ where }: { where: { id?: number } }) {
            const found = users.find((u) => u.id === Number(where?.id));
            return found ? resolveUserRow(found, ['role']) : null;
          },
        };
      }

      throw new Error(`Unexpected strapi.query uid: ${uid}`);
    },

    documents(uid: string) {
      if (uid === 'plugin::users-permissions.user') {
        return {
          async findMany(params: any = {}) {
            calls.userFindMany.push({ start: params.start, limit: params.limit });
            let list = [...users];
            if (params.filters?.id != null) {
              list = list.filter((u) => u.id === Number(params.filters.id));
            }
            if (Array.isArray(params.sort) && params.sort.includes('id:asc')) {
              list.sort((a, b) => a.id - b.id);
            }
            const start = params.start ?? 0;
            const end = params.limit !== undefined ? start + params.limit : list.length;
            return list.slice(start, end).map((u) => resolveUserRow(u, params.populate));
          },
          async delete({ documentId }: { documentId: string }) {
            const idx = users.findIndex((u) => u.documentId === documentId);
            if (idx >= 0) {
              const [removed] = users.splice(idx, 1);
              calls.userRemove.push({ documentId });
              return removed;
            }
            return null;
          },
        };
      }

      if (uid === 'api::player.player') {
        return {
          async findMany(params: any = {}) {
            calls.playerFindMany.push({ start: params.start, limit: params.limit });
            let list = [...players];
            if (Array.isArray(params.sort) && params.sort.includes('id:asc')) {
              list.sort((a, b) => a.id - b.id);
            }
            const start = params.start ?? 0;
            const end = params.limit !== undefined ? start + params.limit : list.length;
            return list.slice(start, end).map((p) => resolvePlayerRow(p));
          },
          async update({ documentId, data }: { documentId: string; data: Record<string, any> }) {
            calls.playerUpdate.push({ documentId, data: { ...data } });
            if (seed?.failOnPlayerLinkUpdate) {
              throw new Error('Simulated DB link failure');
            }
            const target = players.find((p) => p.documentId === documentId);
            if (!target) {
              throw new Error(`Player not found: ${documentId}`);
            }
            if ('user' in data) {
              const ref = data.user;
              const matched = users.find(
                (u) => u.documentId === ref || u.id === Number(ref)
              );
              target.user = matched ? { id: matched.id, documentId: matched.documentId } : null;
            }
            return resolvePlayerRow(target);
          },
        };
      }

      throw new Error(`Unexpected strapi.documents uid: ${uid}`);
    },

    plugin(name: string) {
      if (name !== 'users-permissions') {
        throw new Error(`Unexpected plugin: ${name}`);
      }
      return {
        service(serviceName: string) {
          if (serviceName === 'user') {
            return {
              async fetch(id: number) {
                const found = users.find((u) => u.id === Number(id));
                return found ? resolveUserRow(found, ['role']) : null;
              },
              async add(values: Record<string, any>) {
                calls.userAdd.push({ ...values });
                const id = nextUserId++;
                const roleObj = roles.find((r) => r.id === Number(values.role)) ?? null;
                const created: MockUser = {
                  id,
                  documentId: `user-doc-${id}`,
                  username: String(values.username),
                  email: String(values.email),
                  password: `hashed:${values.password}`,
                  resetPasswordToken: null,
                  confirmationToken: null,
                  provider: String(values.provider || 'local'),
                  confirmed: Boolean(values.confirmed),
                  blocked: Boolean(values.blocked),
                  role: roleObj ? { ...roleObj } : null,
                };
                users.push(created);
                return resolveUserRow(created, ['role']);
              },
              async edit(userId: number, params: Record<string, any>) {
                calls.userEdit.push({ id: Number(userId), data: { ...params } });
                const target = users.find((u) => u.id === Number(userId));
                if (!target) {
                  throw new Error(`User not found: ${userId}`);
                }
                if ('role' in params) {
                  const nextRole = roles.find((r) => r.id === Number(params.role)) ?? null;
                  target.role = nextRole ? { ...nextRole } : null;
                }
                if ('confirmed' in params) {
                  target.confirmed = Boolean(params.confirmed);
                }
                if ('blocked' in params) {
                  target.blocked = Boolean(params.blocked);
                }
                return resolveUserRow(target, ['role']);
              },
              async remove(params: { id: number }) {
                calls.userRemove.push({ ...params });
                const idx = users.findIndex((u) => u.id === Number(params.id));
                if (idx >= 0) {
                  const [removed] = users.splice(idx, 1);
                  return removed;
                }
                return null;
              },
            };
          }
          throw new Error(`Unexpected users-permissions service: ${serviceName}`);
        },
      };
    },

    store({ key }: { key: string }) {
      return {
        async get() {
          return storeData[key];
        },
        async set({ value }: { value: any }) {
          storeData[key] = value;
        },
      };
    },
  };

  return { strapi, roles, permissions, users, players, storeData, calls };
}

async function withGlobalStrapi<T>(mockStrapi: any, fn: () => Promise<T>): Promise<T> {
  const prev = (globalThis as any).strapi;
  (globalThis as any).strapi = mockStrapi;
  try {
    return await fn();
  } finally {
    if (prev === undefined) {
      delete (globalThis as any).strapi;
    } else {
      (globalThis as any).strapi = prev;
    }
  }
}

function createMockKoaCtx(options: { user?: any; body?: any; query?: any } = {}) {
  const ctx: any = {
    status: 200,
    body: undefined,
    query: options.query ?? {},
    request: {
      body: options.body ?? {},
    },
    state: {
      user: options.user,
    },
    unauthorized() {
      ctx.status = 401;
      ctx.body = { error: { status: 401, message: 'Unauthorized' } };
      return ctx.body;
    },
  };
  return ctx;
}

describe('SPEC §6.1: Authorization guard & controller enforcement', () => {
  it('rejects unauthenticated (401), authenticated non-admin (403), and blocked admin (403) on candidates and invite', async () => {
    const mock = createMockStrapi({
      users: [
        { id: 10, username: 'member', roleType: 'authenticated', blocked: false },
        { id: 11, username: 'blocked_admin', roleType: 'tournament_admin', blocked: true },
        { id: 12, username: 'active_admin', roleType: 'tournament_admin', blocked: false },
      ],
    });

    await withGlobalStrapi(mock.strapi, async () => {
      // Unauthenticated -> 401
      for (const action of ['candidates', 'invite'] as const) {
        const ctx = createMockKoaCtx({
          body: action === 'invite' ? { targetType: 'user', userId: 10 } : undefined,
        });
        const res = await adminInviteController[action](ctx);
        assert.equal(ctx.status, 401);
        assert.equal(ctx.body.error.status, 401);
        assert.equal(res, undefined);
      }

      // Non-admin authenticated -> 403
      for (const action of ['candidates', 'invite'] as const) {
        const ctx = createMockKoaCtx({
          user: { id: 10, username: 'member', blocked: false, role: { id: 2, type: 'authenticated' } },
          body: action === 'invite' ? { targetType: 'user', userId: 10 } : undefined,
        });
        await adminInviteController[action](ctx);
        assert.equal(ctx.status, 403);
        assert.equal(ctx.body.error.status, 403);
      }

      // Blocked tournament_admin -> 403
      for (const action of ['candidates', 'invite'] as const) {
        const ctx = createMockKoaCtx({
          user: { id: 11, username: 'blocked_admin', blocked: true, role: { id: 3, type: 'tournament_admin' } },
          body: action === 'invite' ? { targetType: 'user', userId: 10 } : undefined,
        });
        await adminInviteController[action](ctx);
        assert.equal(ctx.status, 403);
        assert.equal(ctx.body.error.status, 403);
      }

      // Active tournament_admin -> 200 on candidates, 200 on promoting member, and 201 on creating player account
      const candCtx = createMockKoaCtx({
        user: { id: 12, username: 'active_admin', blocked: false, role: { id: 3, type: 'tournament_admin' } },
      });
      const candRes = await adminInviteController.candidates(candCtx);
      assert.equal(candCtx.status, 200);
      assert.ok(candRes && typeof candRes === 'object');
      assert.equal(candRes.admins.length, 2);
      assert.equal(candRes.eligibleUsers.length, 1);

      const inviteCtx = createMockKoaCtx({
        user: { id: 12, username: 'active_admin', blocked: false, role: { id: 3, type: 'tournament_admin' } },
        body: { targetType: 'user', userId: 10 },
      });
      const inviteRes = await adminInviteController.invite(inviteCtx);
      assert.equal(inviteCtx.status, 200);
      assert.ok(inviteRes && typeof inviteRes === 'object');
      assert.equal(inviteRes.status, 'promoted');
      assert.equal(inviteRes.user.role?.type, 'tournament_admin');

      mock.players.push({
        id: 50,
        documentId: 'ctrl-player-50',
        name: 'Controller Duelist',
        nickname: null,
        challonge_username: null,
        avatar: null,
        user: null,
      });
      const createCtx = createMockKoaCtx({
        user: { id: 12, username: 'active_admin', blocked: false, role: { id: 3, type: 'tournament_admin' } },
        body: { targetType: 'player', playerId: 'ctrl-player-50' },
      });
      const createRes = await adminInviteController.invite(createCtx);
      assert.equal(createCtx.status, 201);
      assert.ok(createRes && typeof createRes === 'object');
      assert.equal(createRes.accountCreated, true);
      assert.equal(createRes.status, 'created_and_invited');
    });
  });

  it('assertTournamentAdmin resolves missing role/blocked flags via strapi query or documents and rejects missing user with 401', async () => {
    const mock = createMockStrapi({
      users: [
        { id: 1, username: 'admin_only_id', roleType: 'tournament_admin', blocked: false },
        { id: 2, username: 'regular_only_id', roleType: 'authenticated', blocked: false },
      ],
    });

    const resolvedAdmin = await assertTournamentAdmin(mock.strapi, { state: { user: { id: 1 } } });
    assert.equal(resolvedAdmin.role.type, 'tournament_admin');

    await assert.rejects(
      () => assertTournamentAdmin(mock.strapi, { state: { user: { id: 2 } } }),
      (err: any) => err instanceof AdminInviteError && err.status === 403
    );

    await assert.rejects(
      () => assertTournamentAdmin(mock.strapi, { state: { user: { id: 999 } } }),
      (err: any) => err instanceof AdminInviteError && err.status === 401
    );
  });
});

describe('SPEC §6.2: Bootstrap permissions & /api/users/me?populate=role sanitization', () => {
  it('assigns TOURNAMENT_ADMIN_ONLY_ACTIONS only to tournament_admin, strips them from public/authenticated, and grants role.find to admins & authenticated only', async () => {
    // Seed leaked/stale permissions on public & authenticated to verify idempotent cleanup
    const mock = createMockStrapi({
      permissions: [
        { action: 'api::admin-invite.admin-invite.candidates', role: 1 },
        { action: 'api::admin-invite.admin-invite.invite', role: 1 },
        { action: 'plugin::users-permissions.role.find', role: 1 },
        { action: 'api::admin-invite.admin-invite.candidates', role: 2 },
        { action: 'api::admin-invite.admin-invite.invite', role: 2 },
      ],
    });

    await configureRolesAndPermissions(mock.strapi);

    const actionsForRole = (roleId: number) =>
      new Set(mock.permissions.filter((p) => p.role === roleId).map((p) => p.action));

    const publicActions = actionsForRole(1);
    const authActions = actionsForRole(2);
    const adminActions = actionsForRole(3);

    // TOURNAMENT_ADMIN_ONLY_ACTIONS: ONLY on tournament_admin
    for (const action of TOURNAMENT_ADMIN_ONLY_ACTIONS) {
      assert.equal(adminActions.has(action), true, `tournament_admin must have ${action}`);
      assert.equal(authActions.has(action), false, `authenticated must NOT have ${action}`);
      assert.equal(publicActions.has(action), false, `public must NOT have ${action}`);
    }

    // role.find: on tournament_admin and authenticated, NEVER on public
    assert.equal(ADMIN_ALLOWED_ACTIONS.includes('plugin::users-permissions.role.find'), true);
    assert.equal(PUBLIC_ALLOWED_ACTIONS.includes('plugin::users-permissions.role.find'), false);
    assert.equal(adminActions.has('plugin::users-permissions.role.find'), true);
    assert.equal(authActions.has('plugin::users-permissions.role.find'), true);
    assert.equal(publicActions.has('plugin::users-permissions.role.find'), false);

    // Public self-registration disabled
    assert.equal(mock.storeData.advanced.allow_register, false);

    // Re-running bootstrap remains idempotent without duplicate permission rows
    const countBefore = mock.permissions.length;
    await configureRolesAndPermissions(mock.strapi);
    assert.equal(mock.permissions.length, countBefore);
  });

  it('exercises real @strapi/plugin-users-permissions user.me + @strapi/core contentAPI sanitizer to prove role.find preserves user.role', async () => {
    const mock = createMockStrapi({
      users: [
        {
          id: 1,
          username: 'admin_me',
          email: 'admin@mahado.local',
          roleType: 'tournament_admin',
          password: 'super-secret-password',
          resetPasswordToken: 'reset-secret',
          confirmationToken: 'confirm-secret',
        },
        {
          id: 2,
          username: 'auth_me',
          email: 'auth@mahado.local',
          roleType: 'authenticated',
          password: 'another-secret-password',
        },
      ],
    });
    await configureRolesAndPermissions(mock.strapi);

    // Load real Strapi v5 content-api & users-permissions modules from node_modules
    const upRoot = path.dirname(require.resolve('@strapi/plugin-users-permissions/package.json'));
    const coreRoot = path.dirname(require.resolve('@strapi/core/package.json'));
    const createContentAPI = require(path.join(coreRoot, 'dist/services/content-api/index.js'));
    const userSchema = require(path.join(upRoot, 'server/src/content-types/user/index.js'));
    const roleSchema = require(path.join(upRoot, 'server/src/content-types/role/index.js'));
    const upStrategy = require(path.join(upRoot, 'server/src/strategies/users-permissions.js'));
    const userController = require(path.join(upRoot, 'server/src/controllers/user.js'));

    const models: Record<string, any> = {
      'plugin::users-permissions.user': userSchema,
      'plugin::users-permissions.role': roleSchema,
    };

    const strapiHarness: any = {
      isLoaded: false,
      log: { debug() {} },
      contentTypes: models,
      getModel(uid: string) {
        return models[uid];
      },
      sanitizers: {
        get() {
          return [];
        },
      },
      validators: {
        get() {
          return [];
        },
      },
      auth: {
        verify: upStrategy.verify,
      },
      plugin: mock.strapi.plugin,
    };

    const contentAPI = createContentAPI(strapiHarness);
    strapiHarness.contentAPI = contentAPI;

    await withGlobalStrapi(strapiHarness, async () => {
      await contentAPI.permissions.providers.action.register('plugin::users-permissions.user.me', {
        uid: 'plugin::users-permissions.user.me',
      });
      await contentAPI.permissions.providers.action.register('plugin::users-permissions.role.find', {
        uid: 'plugin::users-permissions.role.find',
      });

      const abilityForRole = async (roleId: number, extraExcludedActions: string[] = []) => {
        const rolePerms = mock.permissions
          .filter((p) => p.role === roleId && !extraExcludedActions.includes(p.action))
          .map((p) => ({ action: p.action }));
        return contentAPI.permissions.engine.generateAbility(rolePerms);
      };

      // 1. tournament_admin with bootstrap permissions -> role preserved, private fields stripped
      const adminUser = mock.users[0];
      const adminAbility = await abilityForRole(3);
      const adminCtx = createMockKoaCtx({
        user: adminUser,
        query: { populate: 'role' },
      });
      adminCtx.state.auth = { credentials: adminUser, ability: adminAbility };

      await userController.me(adminCtx);
      assert.equal(adminCtx.body.username, 'admin_me');
      assert.equal(adminCtx.body.role?.type, 'tournament_admin');
      assert.equal(adminCtx.body.role?.name, 'Tournament Admin');
      assert.equal('password' in adminCtx.body, false);
      assert.equal('resetPasswordToken' in adminCtx.body, false);
      assert.equal('confirmationToken' in adminCtx.body, false);

      // 2. authenticated with bootstrap permissions -> role preserved
      const authUser = mock.users[1];
      const authAbility = await abilityForRole(2);
      const authCtx = createMockKoaCtx({
        user: authUser,
        query: { populate: 'role' },
      });
      authCtx.state.auth = { credentials: authUser, ability: authAbility };

      await userController.me(authCtx);
      assert.equal(authCtx.body.username, 'auth_me');
      assert.equal(authCtx.body.role?.type, 'authenticated');

      // 3. Negative control: without plugin::users-permissions.role.find, Strapi strips role!
      const strippedAbility = await abilityForRole(3, ['plugin::users-permissions.role.find']);
      const strippedCtx = createMockKoaCtx({
        user: adminUser,
        query: { populate: 'role' },
      });
      strippedCtx.state.auth = { credentials: adminUser, ability: strippedAbility };

      await userController.me(strippedCtx);
      assert.equal(strippedCtx.body.username, 'admin_me');
      assert.equal(strippedCtx.body.role, undefined);
    });
  });
});

describe('SPEC §6.3: Pure helpers for username, email, default password & player matching', () => {
  it('isTournamentAdminRole and isActiveTournamentAdminUser enforce active tournament_admin only', () => {
    assert.equal(isTournamentAdminRole({ type: 'tournament_admin' }), true);
    assert.equal(isTournamentAdminRole({ type: '  TOURNAMENT_ADMIN ' }), true);
    assert.equal(isTournamentAdminRole({ type: 'authenticated' }), false);
    assert.equal(isTournamentAdminRole(null), false);

    assert.equal(
      isActiveTournamentAdminUser({ blocked: false, role: { type: 'tournament_admin' } }),
      true
    );
    assert.equal(
      isActiveTournamentAdminUser({ blocked: true, role: { type: 'tournament_admin' } }),
      false
    );
    assert.equal(
      isActiveTournamentAdminUser({ blocked: false, role: { type: 'authenticated' } }),
      false
    );
  });

  it('buildUniqueUsername pads < 3 chars, strips diacritics/spaces, and disambiguates collisions case-insensitively', () => {
    assert.equal(buildUniqueUsername('An', []), 'an_player');
    assert.equal(buildUniqueUsername('Anh Đạt', []), 'anh_dat');
    assert.equal(buildUniqueUsername('  ', []), 'user_player');
    assert.equal(
      buildUniqueUsername('Seto Kaiba', [{ username: 'seto_kaiba' }, { username: 'Seto_Kaiba_2' }]),
      'seto_kaiba_3'
    );
  });

  it('buildUniqueEmail handles blank fallback, Vietnamese diacritics, collision suffixes, validation & 409 conflict', () => {
    // Blank / whitespace falls back to <slug>@mahado.local
    assert.equal(
      buildUniqueEmail('Đặng Minh Quân', [], '   '),
      'dang.minh.quan@mahado.local'
    );
    assert.equal(
      buildUniqueEmail('Đặng Minh Quân', [{ email: 'DANG.MINH.QUAN@MAHADO.LOCAL' }], ''),
      'dang.minh.quan.2@mahado.local'
    );

    // Explicit email trimmed & lowercased
    assert.equal(
      buildUniqueEmail('Kaiba', [], '  Kaiba.Corp@Example.COM  '),
      'kaiba.corp@example.com'
    );

    // Invalid explicit email -> 400
    assert.throws(
      () => buildUniqueEmail('Kaiba', [], 'invalid-email'),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );

    // Case-insensitive duplicate explicit email -> 409
    assert.throws(
      () =>
        buildUniqueEmail(
          'Kaiba',
          [{ email: 'Kaiba.Corp@Example.com' }],
          'kaiba.corp@example.com'
        ),
      (err: any) => err instanceof AdminInviteError && err.status === 409
    );
  });

  it('resolveDefaultInvitePassword uses DEFAULT_INVITE_PASSWORD or Mahado@123 and rejects < 6 chars', () => {
    assert.equal(resolveDefaultInvitePassword({}), 'Mahado@123');
    assert.equal(resolveDefaultInvitePassword({ DEFAULT_INVITE_PASSWORD: '   ' }), 'Mahado@123');
    assert.equal(
      resolveDefaultInvitePassword({ DEFAULT_INVITE_PASSWORD: '  CustomPass#99 ' }),
      'CustomPass#99'
    );
    assert.throws(
      () => resolveDefaultInvitePassword({ DEFAULT_INVITE_PASSWORD: '12345' }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );
  });

  it('findMatchedUserForPlayer follows priority (explicit -> name -> challonge_username) and skips users owned by other players', () => {
    const users = [
      { id: 1, documentId: 'u1', username: 'explicit_user' },
      { id: 2, documentId: 'u2', username: 'Yugi Muto' },
      { id: 3, documentId: 'u3', username: 'pharaoh_yugi' },
    ];
    const ownership = new Map<number, string>([[2, 'other-player-doc']]);

    // 1. Explicit link wins
    assert.equal(
      findMatchedUserForPlayer(
        { documentId: 'p1', name: 'Yugi Muto', challonge_username: 'pharaoh_yugi', user: { id: 1 } },
        users,
        ownership
      )?.id,
      1
    );

    // 2. Name skipped because u2 belongs to other-player-doc -> falls back to challonge_username (u3)
    assert.equal(
      findMatchedUserForPlayer(
        { documentId: 'p2', name: '  yugi muto ', challonge_username: 'PHARAOH_YUGI', user: null },
        users,
        ownership
      )?.id,
      3
    );

    // 3. No match
    assert.equal(
      findMatchedUserForPlayer(
        { documentId: 'p3', name: 'Joey Wheeler', challonge_username: null, user: null },
        users,
        ownership
      ),
      null
    );
  });
});

describe('SPEC §6.3: Candidates pagination, security invariants & invite flows', () => {
  it('getAdminInviteCandidates paginates > 200 users and > 200 players without truncation and never leaks secrets', async () => {
    const seedUsers = Array.from({ length: 245 }, (_, idx) => ({
      id: idx + 1,
      username: `user_${String(idx + 1).padStart(3, '0')}`,
      email: `user${idx + 1}@mahado.local`,
      roleType: idx === 0 || idx === 244 ? 'tournament_admin' : 'authenticated',
      password: `secret-pass-${idx + 1}`,
    }));
    const seedPlayers = Array.from({ length: 230 }, (_, idx) => ({
      id: idx + 1,
      documentId: `p-doc-${idx + 1}`,
      name: `Player ${String(idx + 1).padStart(3, '0')}`,
      challonge_username: idx === 229 ? 'user_245' : null,
    }));

    const mock = createMockStrapi({ users: seedUsers, players: seedPlayers });
    const res = await getAdminInviteCandidates(mock.strapi, {
      env: { DEFAULT_INVITE_PASSWORD: 'SecretEnvPassword1' },
    });

    assert.equal(mock.calls.userFindMany.length, 2);
    assert.equal(mock.calls.playerFindMany.length, 2);
    assert.equal(res.admins.length, 2);
    assert.equal(res.eligibleUsers.length, 243);
    assert.equal(res.players.length, 230);
    assert.equal(res.defaultPasswordConfigured, true);

    // Last-page player matched last-page admin user via challonge_username
    const lastPlayer = res.players.find((p) => p.documentId === 'p-doc-230')!;
    assert.equal(lastPlayer.inviteStatus, 'already_admin');
    assert.equal(lastPlayer.linkedUser?.username, 'user_245');

    // Security invariant: never expose password, tokens, or defaultPassword
    const serialized = JSON.stringify(res);
    assert.equal(serialized.includes('secret-pass-'), false);
    assert.equal(serialized.includes('secret-reset-token'), false);
    assert.equal(serialized.includes('secret-confirm-token'), false);
    assert.equal(serialized.includes('SecretEnvPassword1'), false);
    assert.equal('defaultPassword' in res, false);
  });

  it('invites existing non-admin user via numeric ID without resetting password, handles already_admin idempotently, and rejects blocked user', async () => {
    const mock = createMockStrapi({
      users: [
        { id: 5, username: 'duelist_5', password: 'keep-this-password', roleType: 'authenticated', confirmed: false },
        { id: 6, username: 'admin_6', roleType: 'tournament_admin' },
        { id: 7, username: 'blocked_7', roleType: 'authenticated', blocked: true },
      ],
    });

    // Promote user 5
    const promoted = await inviteAdminTarget(mock.strapi, { targetType: 'user', userId: 5 });
    assert.equal(promoted.status, 'promoted');
    assert.equal(promoted.accountCreated, false);
    assert.equal(promoted.defaultPassword, undefined);
    assert.equal(promoted.user.role?.type, 'tournament_admin');
    assert.equal(mock.calls.userEdit.length, 1);
    assert.deepEqual(mock.calls.userEdit[0], {
      id: 5,
      data: { role: 3, confirmed: true },
    });
    assert.equal(mock.users.find((u) => u.id === 5)?.password, 'keep-this-password');

    // Idempotent already_admin for user 6
    const already = await inviteAdminTarget(mock.strapi, { targetType: 'user', userId: 6 });
    assert.equal(already.status, 'already_admin');
    assert.equal(already.accountCreated, false);
    assert.equal(mock.calls.userEdit.length, 1);
    assert.equal(mock.calls.userAdd.length, 0);

    // Blocked user 7 -> 400
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'user', userId: 7 }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );
  });

  it('promotes player with matched existing user (by name or challonge_username), backfills player.user, and rejects blocked linked user', async () => {
    const mock = createMockStrapi({
      users: [
        { id: 20, username: 'Mai Valentine', password: 'mai-password', roleType: 'authenticated' },
        { id: 21, username: 'bandit_keith', password: 'keith-password', roleType: 'authenticated' },
        { id: 22, username: 'blocked_player_user', roleType: 'authenticated', blocked: true },
      ],
      players: [
        { id: 100, documentId: 'p-mai', name: 'Mai Valentine' },
        { id: 101, documentId: 'p-keith', name: 'Keith Howard', challonge_username: 'bandit_keith' },
        { id: 102, documentId: 'p-blocked', name: 'Blocked Player', userId: 22 },
      ],
    });

    // Matched by name -> promotes + backfills player.user
    const resMai = await inviteAdminTarget(mock.strapi, { targetType: 'player', playerId: 'p-mai' });
    assert.equal(resMai.status, 'promoted');
    assert.equal(resMai.accountCreated, false);
    assert.equal(resMai.user.role?.type, 'tournament_admin');
    assert.equal(mock.users.find((u) => u.id === 20)?.password, 'mai-password');
    assert.deepEqual(mock.players.find((p) => p.documentId === 'p-mai')?.user, {
      id: 20,
      documentId: 'user-doc-20',
    });

    // Matched by challonge_username -> promotes + backfills player.user
    const resKeith = await inviteAdminTarget(mock.strapi, { targetType: 'player', playerId: 'p-keith' });
    assert.equal(resKeith.status, 'promoted');
    assert.equal(resKeith.accountCreated, false);
    assert.equal(mock.users.find((u) => u.id === 21)?.password, 'keith-password');
    assert.deepEqual(mock.players.find((p) => p.documentId === 'p-keith')?.user, {
      id: 21,
      documentId: 'user-doc-21',
    });

    // Blocked linked user -> 400
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'player', playerId: 'p-blocked' }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );
  });

  it('auto-creates confirmed tournament_admin account for unlinked player, disambiguates collisions, links player, and supports env default password', async () => {
    const mock = createMockStrapi({
      users: [{ id: 1, username: 'an_player', email: 'existing@mahado.local', roleType: 'tournament_admin' }],
      players: [
        { id: 200, documentId: 'p-short', name: 'An' },
        { id: 201, documentId: 'p-vn', name: 'Nguyễn Văn Hùng' },
      ],
    });

    // Short name (< 3 chars) colliding with existing 'an_player' -> 'an_player_2' + default 'Mahado@123'
    const resShort = await inviteAdminTarget(
      mock.strapi,
      { targetType: 'player', playerId: 'p-short', email: '   ' },
      { env: {} }
    );
    assert.equal(resShort.status, 'created_and_invited');
    assert.equal(resShort.accountCreated, true);
    assert.equal(resShort.defaultPassword, 'Mahado@123');
    assert.equal(resShort.user.username, 'an_player_2');
    assert.equal(resShort.user.email, 'an.player.2@mahado.local');
    assert.equal(resShort.user.confirmed, true);
    assert.equal(resShort.user.blocked, false);
    assert.equal(resShort.user.role?.type, 'tournament_admin');
    assert.deepEqual(mock.players.find((p) => p.documentId === 'p-short')?.user, {
      id: resShort.user.id,
      documentId: resShort.user.documentId,
    });

    // Custom explicit email + custom DEFAULT_INVITE_PASSWORD
    const resVn = await inviteAdminTarget(
      mock.strapi,
      { targetType: 'player', playerId: 'p-vn', email: 'Hung.NV@Mahado.VN' },
      { env: { DEFAULT_INVITE_PASSWORD: 'EnvAdmin@2026' } }
    );
    assert.equal(resVn.status, 'created_and_invited');
    assert.equal(resVn.accountCreated, true);
    assert.equal(resVn.defaultPassword, 'EnvAdmin@2026');
    assert.equal(resVn.user.username, 'nguyen_van_hung');
    assert.equal(resVn.user.email, 'hung.nv@mahado.vn');

    // Verify password passed to userService.add
    assert.equal(mock.calls.userAdd[1].password, 'EnvAdmin@2026');
    assert.equal(mock.calls.userAdd[1].confirmed, true);
    assert.equal(mock.calls.userAdd[1].blocked, false);
    assert.equal(mock.calls.userAdd[1].role, 3);
  });

  it('cleans up created user if linking player fails and validates error paths (400/404)', async () => {
    const mock = createMockStrapi({
      players: [{ id: 300, documentId: 'p-fail-link', name: 'Bakura' }],
      failOnPlayerLinkUpdate: true,
    });

    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'player', playerId: 'p-fail-link' }),
      /Simulated DB link failure/
    );
    assert.equal(mock.calls.userAdd.length, 1);
    assert.equal(mock.calls.userRemove.length, 1);
    assert.equal(mock.users.length, 0);

    // Validation & 404 cases
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'invalid' } as any),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'user', userId: '' }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'user', userId: 9999 }),
      (err: any) => err instanceof AdminInviteError && err.status === 404
    );
    await assert.rejects(
      () => inviteAdminTarget(mock.strapi, { targetType: 'player', playerId: 'missing-doc' }),
      (err: any) => err instanceof AdminInviteError && err.status === 404
    );
  });

  it('supports custom username and optional password override when auto-creating player admin account', async () => {
    const mock = createMockStrapi({
      users: [{ id: 1, username: 'existing_admin', email: 'admin@mahado.local', roleType: 'tournament_admin' }],
      players: [
        { id: 400, documentId: 'p-custom', name: 'Anh Đạt' },
        { id: 401, documentId: 'p-default-pw', name: 'Jack Vũ' },
      ],
    });

    // Rejects short custom username (< 3)
    await assert.rejects(
      () =>
        inviteAdminTarget(mock.strapi, {
          targetType: 'player',
          playerId: 'p-custom',
          username: 'ab',
        }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );

    // Rejects colliding custom username (409)
    await assert.rejects(
      () =>
        inviteAdminTarget(mock.strapi, {
          targetType: 'player',
          playerId: 'p-custom',
          username: 'EXISTING_ADMIN',
        }),
      (err: any) => err instanceof AdminInviteError && err.status === 409
    );

    // Rejects short custom password (< 6)
    await assert.rejects(
      () =>
        inviteAdminTarget(mock.strapi, {
          targetType: 'player',
          playerId: 'p-custom',
          username: 'anhdat_admin',
          password: '123',
        }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );

    // Rejects Vietnamese diacritics & spaces in explicit username (400)
    await assert.rejects(
      () =>
        inviteAdminTarget(mock.strapi, {
          targetType: 'player',
          playerId: 'p-custom',
          username: 'Anh Đạt',
        }),
      (err: any) => err instanceof AdminInviteError && err.status === 400
    );

    // Creates account with custom username and custom password (no email needed)
    const resCustom = await inviteAdminTarget(mock.strapi, {
      targetType: 'player',
      playerId: 'p-custom',
      username: 'anhdat_admin',
      password: 'CustomPass@99',
    });
    assert.equal(resCustom.status, 'created_and_invited');
    assert.equal(resCustom.user.username, 'anhdat_admin');
    assert.equal(resCustom.user.email, 'anhdat.admin@mahado.local');
    assert.equal(resCustom.defaultPassword, 'CustomPass@99');
    assert.equal(mock.calls.userAdd[0].password, 'CustomPass@99');

    // Blank custom password falls back to default password
    const resDefault = await inviteAdminTarget(
      mock.strapi,
      {
        targetType: 'player',
        playerId: 'p-default-pw',
        username: 'jack_vu',
        password: '   ',
      },
      { env: {} }
    );
    assert.equal(resDefault.user.username, 'jack_vu');
    assert.equal(resDefault.defaultPassword, 'Mahado@123');
    assert.equal(mock.calls.userAdd[1].password, 'Mahado@123');
  });
});
