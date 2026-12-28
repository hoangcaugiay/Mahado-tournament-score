import { factories } from '@strapi/strapi';

async function findActiveSeason(strapi: any, excludeIdentifier?: string) {
  const activeSeasons = await strapi.documents('api::season.season').findMany({
    filters: { status: 'active' },
    limit: 5,
  });

  if (!excludeIdentifier) {
    return activeSeasons[0] || null;
  }

  return (
    activeSeasons.find(
      (s: any) =>
        s.documentId !== excludeIdentifier &&
        String(s.id) !== String(excludeIdentifier)
    ) || null
  );
}

export default factories.createCoreController('api::season.season', ({ strapi }) => ({
  async create(ctx) {
    const body = (ctx.request.body ||= {});
    const data = (body.data ||= {});

    if (data.status === 'active') {
      const existingActive = await findActiveSeason(strapi);
      if (existingActive) {
        return ctx.badRequest(
          `Chỉ được phép có 1 mùa giải đang diễn ra cùng lúc. Mùa "${existingActive.name}" hiện đang hoạt động, vui lòng End mùa giải đó trước.`
        );
      }
      if (!data.start_date) {
        data.start_date = new Date().toISOString();
      }
    } else if (!data.status) {
      data.status = 'upcoming';
    }

    return await super.create(ctx);
  },

  async update(ctx) {
    const { id } = ctx.params;
    const body = (ctx.request.body ||= {});
    const data = (body.data ||= {});

    if (data.status === 'active') {
      const otherActive = await findActiveSeason(strapi, id);
      if (otherActive) {
        return ctx.badRequest(
          `Chỉ được phép có 1 mùa giải đang diễn ra cùng lúc. Mùa "${otherActive.name}" hiện đang hoạt động, vui lòng End mùa giải đó trước.`
        );
      }
      const current = await strapi.documents('api::season.season').findOne({
        documentId: id,
      });
      if (!data.start_date && !current?.start_date) {
        data.start_date = new Date().toISOString();
      }
    }

    if (data.status === 'ended' && !data.end_date) {
      data.end_date = new Date().toISOString();
    }

    return await super.update(ctx);
  },
}));
