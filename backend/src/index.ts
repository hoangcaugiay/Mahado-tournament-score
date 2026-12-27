import { backfillTournamentTiers, seedDatabase } from './seed';

const PUBLIC_ALLOWED_ACTIONS = [
  'api::season.season.find',
  'api::season.season.findOne',
  'api::player.player.find',
  'api::player.player.findOne',
  'api::player.player.history',
  'api::tournament.tournament.find',
  'api::tournament.tournament.findOne',
  'api::round-score.round-score.find',
  'api::round-score.round-score.findOne',
  'api::leaderboard.leaderboard.index',
];

const PUBLIC_FORBIDDEN_PREFIXES = [
  'api::season.season.create',
  'api::season.season.update',
  'api::season.season.delete',
  'api::player.player.create',
  'api::player.player.update',
  'api::player.player.delete',
  'api::tournament.tournament.create',
  'api::tournament.tournament.update',
  'api::tournament.tournament.delete',
  'api::tournament.tournament.importChallonge',
  'api::round-score.round-score.create',
  'api::round-score.round-score.update',
  'api::round-score.round-score.delete',
  'api::round-score.round-score.bulkUpsert',
];

const ADMIN_ALLOWED_ACTIONS = [
  ...PUBLIC_ALLOWED_ACTIONS,
  'api::season.season.create',
  'api::season.season.update',
  'api::season.season.delete',
  'api::player.player.create',
  'api::player.player.update',
  'api::player.player.delete',
  'api::tournament.tournament.create',
  'api::tournament.tournament.update',
  'api::tournament.tournament.delete',
  'api::tournament.tournament.importChallonge',
  'api::round-score.round-score.create',
  'api::round-score.round-score.update',
  'api::round-score.round-score.delete',
  'api::round-score.round-score.bulkUpsert',
  'plugin::upload.content-api.upload',
  'plugin::upload.content-api.find',
  'plugin::upload.content-api.findOne',
  'plugin::users-permissions.user.me',
];

async function ensurePermission(strapi: any, roleId: number, action: string) {
  const existing = await strapi.query('plugin::users-permissions.permission').findOne({
    where: {
      role: roleId,
      action,
    },
  });

  if (!existing) {
    await strapi.query('plugin::users-permissions.permission').create({
      data: {
        action,
        role: roleId,
      },
    });
  }
}

async function removePermission(strapi: any, roleId: number, action: string) {
  const existing = await strapi.query('plugin::users-permissions.permission').findOne({
    where: {
      role: roleId,
      action,
    },
  });
  if (existing) {
    await strapi.query('plugin::users-permissions.permission').delete({
      where: { id: existing.id },
    });
  }
}

async function configureRolesAndPermissions(strapi: any) {
  const roleQuery = strapi.query('plugin::users-permissions.role');

  // 1. Public role: strictly read-only
  const publicRole = await roleQuery.findOne({ where: { type: 'public' } });
  if (publicRole) {
    for (const action of PUBLIC_ALLOWED_ACTIONS) {
      await ensurePermission(strapi, publicRole.id, action);
    }
    for (const forbidden of PUBLIC_FORBIDDEN_PREFIXES) {
      await removePermission(strapi, publicRole.id, forbidden);
    }
  }

  // 2. Ensure custom role "tournament_admin" exists
  let tournamentAdminRole = await roleQuery.findOne({
    where: { type: 'tournament_admin' },
  });
  if (!tournamentAdminRole) {
    tournamentAdminRole = await roleQuery.create({
      data: {
        name: 'Tournament Admin',
        description: 'Toàn quyền quản lý mùa giải, giải đấu, người chơi và điểm số',
        type: 'tournament_admin',
      },
    });
  }

  for (const action of ADMIN_ALLOWED_ACTIONS) {
    await ensurePermission(strapi, tournamentAdminRole.id, action);
  }

  // 3. Grant same admin management permissions to default "authenticated" role
  //    while disabling public self-registration so only admin-created users can log in.
  const authenticatedRole = await roleQuery.findOne({ where: { type: 'authenticated' } });
  if (authenticatedRole) {
    for (const action of ADMIN_ALLOWED_ACTIONS) {
      await ensurePermission(strapi, authenticatedRole.id, action);
    }
  }

  // Disable public self-registration so anonymous visitors cannot elevate to Authenticated
  const advancedStore = strapi.store({
    type: 'plugin',
    name: 'users-permissions',
    key: 'advanced',
  });
  const currentAdvanced = (await advancedStore.get()) || {};
  if (currentAdvanced.allow_register !== false) {
    await advancedStore.set({
      value: {
        ...currentAdvanced,
        allow_register: false,
      },
    });
  }
}

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    try {
      await configureRolesAndPermissions(strapi);
      strapi.log.info('[bootstrap] Đã cấu hình phân quyền Public (read-only) & Tournament Admin.');
    } catch (err) {
      strapi.log.error('[bootstrap] Lỗi cấu hình phân quyền:', err);
    }

    const shouldAutoSeed =
      process.env.AUTO_SEED === 'true' ||
      (process.env.AUTO_SEED !== 'false' && process.env.NODE_ENV !== 'production');

    if (shouldAutoSeed) {
      try {
        await seedDatabase(strapi);
      } catch (err) {
        strapi.log.error('[bootstrap] Lỗi auto-seed dữ liệu mẫu:', err);
      }
    }

    try {
      await backfillTournamentTiers(strapi);
    } catch (err) {
      strapi.log.error('[bootstrap] Lỗi backfill tier cho giải đấu:', err);
    }
  },
};
