import { createStrapi } from '@strapi/strapi';
import { seedDatabase } from '../src/seed';

async function main() {
  const app = await createStrapi({ distDir: './dist' }).load();
  try {
    await seedDatabase(app);
  } finally {
    await app.destroy();
  }
}

main().catch((err) => {
  console.error('[seed] Lỗi khi chạy seed:', err);
  process.exit(1);
});
