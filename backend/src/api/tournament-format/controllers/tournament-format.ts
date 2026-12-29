import { factories } from '@strapi/strapi';

const ALLOWED_FORMAT_COLORS = new Set(['cyan', 'purple', 'amber', 'emerald', 'rose']);

function normalizeSlug(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeColor(raw: unknown): string {
  const c = String(raw || '').trim().toLowerCase();
  return ALLOWED_FORMAT_COLORS.has(c) ? c : 'cyan';
}

export default factories.createCoreController(
  'api::tournament-format.tournament-format',
  ({ strapi }) => ({
    async create(ctx) {
      const body = (ctx.request.body ||= {});
      const data = (body.data ||= {});

      const name = String(data.name || '').trim();
      if (!name) {
        return ctx.badRequest('Tên format không được để trống.');
      }

      const slug = normalizeSlug(data.slug || name);
      if (!slug || slug === 'all') {
        return ctx.badRequest('Mã slug format không hợp lệ.');
      }

      const existing = await strapi
        .documents('api::tournament-format.tournament-format')
        .findMany({
          filters: { slug },
          limit: 1,
        });
      if (existing.length > 0) {
        return ctx.badRequest(`Format "${slug}" đã tồn tại.`);
      }

      data.name = name;
      data.slug = slug;
      data.color = normalizeColor(data.color);
      data.short_label = data.short_label ? String(data.short_label).trim() : name.slice(0, 6);
      if (data.sort_order == null) data.sort_order = 10;
      if (data.is_active == null) data.is_active = true;

      return await super.create(ctx);
    },

    async update(ctx) {
      const { id } = ctx.params;
      const body = (ctx.request.body ||= {});
      const data = (body.data ||= {});

      if (data.name !== undefined) {
        const name = String(data.name || '').trim();
        if (!name) {
          return ctx.badRequest('Tên format không được để trống.');
        }
        data.name = name;
      }

      if (data.slug !== undefined) {
        const slug = normalizeSlug(data.slug);
        if (!slug || slug === 'all') {
          return ctx.badRequest('Mã slug format không hợp lệ.');
        }
        const existing = await strapi
          .documents('api::tournament-format.tournament-format')
          .findMany({
            filters: { slug },
            limit: 1,
          });
        if (existing.length > 0 && existing[0].documentId !== id) {
          return ctx.badRequest(`Format "${slug}" đã tồn tại.`);
        }
        data.slug = slug;
      }

      if (data.color !== undefined) {
        data.color = normalizeColor(data.color);
      }

      return await super.update(ctx);
    },
  })
);
