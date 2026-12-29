import { backfillTournamentTiers, ensureDefaultFormats, seedDatabase } from './seed';
import { runInChunks } from './utils/scoring';

export const PUBLIC_ALLOWED_ACTIONS = [
  'api::season.season.find',
  'api::season.season.findOne',
  'api::player.player.find',
  'api::player.player.findOne',
  'api::player.player.history',
  'api::tournament.tournament.find',
  'api::tournament.tournament.findOne',
  'api::tournament-format.tournament-format.find',
  'api::tournament-format.tournament-format.findOne',
  'api::round-score.round-score.find',
  'api::round-score.round-score.findOne',
  'api::leaderboard.leaderboard.index',
  'api::leaderboard.leaderboard.syncVersion',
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
  'api::tournament.tournament.previewChallonge',
  'api::tournament.tournament.importSchedule',
  'api::leaderboard.leaderboard.importLeaderboard',
  'api::tournament-format.tournament-format.create',
  'api::tournament-format.tournament-format.update',
  'api::tournament-format.tournament-format.delete',
  'api::round-score.round-score.create',
  'api::round-score.round-score.update',
  'api::round-score.round-score.delete',
  'api::round-score.round-score.bulkUpsert',
];

export const ADMIN_ALLOWED_ACTIONS = [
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
  'api::tournament.tournament.previewChallonge',
  'api::tournament.tournament.importSchedule',
  'api::leaderboard.leaderboard.importLeaderboard',
  'api::tournament-format.tournament-format.create',
  'api::tournament-format.tournament-format.update',
  'api::tournament-format.tournament-format.delete',
  'api::round-score.round-score.create',
  'api::round-score.round-score.update',
  'api::round-score.round-score.delete',
  'api::round-score.round-score.bulkUpsert',
  'plugin::upload.content-api.upload',
  'plugin::upload.content-api.find',
  'plugin::upload.content-api.findOne',
  'plugin::users-permissions.user.me',
  'plugin::users-permissions.role.find',
];

export const TOURNAMENT_ADMIN_ONLY_ACTIONS = [
  'api::admin-invite.admin-invite.candidates',
  'api::admin-invite.admin-invite.invite',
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

export async function configureRolesAndPermissions(strapi: any) {
  const roleQuery = strapi.query('plugin::users-permissions.role');

  // 1. Public role: strictly read-only
  const publicRole = await roleQuery.findOne({ where: { type: 'public' } });
  if (publicRole) {
    for (const action of PUBLIC_ALLOWED_ACTIONS) {
      await ensurePermission(strapi, publicRole.id, action);
    }
    for (const forbidden of [
      ...PUBLIC_FORBIDDEN_PREFIXES,
      ...TOURNAMENT_ADMIN_ONLY_ACTIONS,
      'plugin::users-permissions.role.find',
    ]) {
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

  for (const action of [...ADMIN_ALLOWED_ACTIONS, ...TOURNAMENT_ADMIN_ONLY_ACTIONS]) {
    await ensurePermission(strapi, tournamentAdminRole.id, action);
  }

  // 3. Grant same admin management permissions to default "authenticated" role
  //    while disabling public self-registration so only admin-created users can log in.
  //    Admin-only invite actions MUST remain restricted to tournament_admin.
  const authenticatedRole = await roleQuery.findOne({ where: { type: 'authenticated' } });
  if (authenticatedRole) {
    for (const action of ADMIN_ALLOWED_ACTIONS) {
      await ensurePermission(strapi, authenticatedRole.id, action);
    }
    for (const adminOnlyAction of TOURNAMENT_ADMIN_ONLY_ACTIONS) {
      await removePermission(strapi, authenticatedRole.id, adminOnlyAction);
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

function slugifyText(input: string): string {
  const normalized = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || `item-${Date.now()}`;
}

export default {
  register({ strapi }: { strapi: any }) {
    // Auto-populate unique slug for season & tournament when REST API omits it
    strapi.documents.use(async (context: any, next: () => Promise<any>) => {
      const slugUids = ['api::season.season', 'api::tournament.tournament'];
      if (
        slugUids.includes(context.uid) &&
        context.action === 'create' &&
        context.params?.data &&
        !context.params.data.slug &&
        context.params.data.name
      ) {
        const base = slugifyText(String(context.params.data.name));
        let candidate = base;
        let suffix = 1;
        while (
          (await strapi.documents(context.uid).findMany({
            filters: { slug: candidate },
            limit: 1,
          })).length > 0
        ) {
          suffix += 1;
          candidate = `${base}-${suffix}`;
        }
        context.params.data.slug = candidate;
      }
      return next();
    });

    // Clean up orphan round_scores before deleting a player or tournament
    strapi.documents.use(async (context: any, next: () => Promise<any>) => {
      if (
        context.action === 'delete' &&
        (context.uid === 'api::player.player' || context.uid === 'api::tournament.tournament')
      ) {
        const documentId = context.params?.documentId;
        if (documentId) {
          const relationField =
            context.uid === 'api::player.player' ? 'player' : 'tournament';
          const orphanScores = await strapi
            .documents('api::round-score.round-score')
            .findMany({
              filters: {
                [relationField]: { documentId },
              },
              fields: ['documentId'],
              limit: 10000,
            });

          await runInChunks(orphanScores, 20, async (score: any) => {
            await strapi.documents('api::round-score.round-score').delete({
              documentId: score.documentId,
            });
          });
        }
      }
      return next();
    });
  },

  async bootstrap({ strapi }: { strapi: any }) {
    try {
      await configureRolesAndPermissions(strapi);
      strapi.log.info('[bootstrap] Đã cấu hình phân quyền Public (read-only) & Tournament Admin.');
    } catch (err) {
      strapi.log.error('[bootstrap] Lỗi cấu hình phân quyền:', err);
    }

    const shouldAutoSeed = process.env.AUTO_SEED === 'true';

    if (shouldAutoSeed) {
      try {
        await seedDatabase(strapi);
      } catch (err) {
        strapi.log.error('[bootstrap] Lỗi auto-seed dữ liệu mẫu:', err);
      }
    }

    try {
      await ensureDefaultFormats(strapi);
    } catch (err) {
      strapi.log.error('[bootstrap] Lỗi khởi tạo format mặc định:', err);
    }

    try {
      await backfillTournamentTiers(strapi);
    } catch (err) {
      strapi.log.error('[bootstrap] Lỗi backfill tier cho giải đấu:', err);
    }
  },
};
