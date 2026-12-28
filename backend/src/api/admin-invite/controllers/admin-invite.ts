import {
  AdminInviteError,
  assertTournamentAdmin,
  getAdminInviteCandidates,
  inviteAdminTarget,
} from '../../../utils/admin-invite';

function respondAdminInviteError(ctx: any, err: AdminInviteError) {
  ctx.status = err.status;
  ctx.body = {
    error: {
      status: err.status,
      name: err.name,
      message: err.message,
    },
  };
}

export default {
  async candidates(ctx: any) {
    try {
      await assertTournamentAdmin(strapi, ctx);
      return await getAdminInviteCandidates(strapi);
    } catch (err) {
      if (err instanceof AdminInviteError) {
        return respondAdminInviteError(ctx, err);
      }
      throw err;
    }
  },

  async invite(ctx: any) {
    try {
      await assertTournamentAdmin(strapi, ctx);
      const result = await inviteAdminTarget(strapi, ctx.request?.body || {});
      ctx.status = result.accountCreated ? 201 : 200;
      return result;
    } catch (err) {
      if (err instanceof AdminInviteError) {
        return respondAdminInviteError(ctx, err);
      }
      throw err;
    }
  },
};
