import { DEFAULT_SCORING_RULE } from './utils/scoring';

interface SeedPlayer {
  name: string;
  nickname: string;
  challonge_username: string;
  bio: string;
}

const SAMPLE_PLAYERS: SeedPlayer[] = [
  {
    name: 'Yami Phan',
    nickname: 'Pharaoh',
    challonge_username: 'yami_phan',
    bio: 'Chuyên sử dụng Dark Magician & Branded. Vô địch nhiều giải cộng đồng cuối tuần.',
  },
  {
    name: 'Kaiba Nguyễn',
    nickname: 'BlueEyes',
    challonge_username: 'kaiba_nguyen',
    bio: 'Lối chơi kiểm soát tempo sắc bén với Blue-Eyes và Ryzeal.',
  },
  {
    name: 'Joey Trần',
    nickname: 'RedEyes',
    challonge_username: 'joey_tran',
    bio: 'Chuyên gia lật kèo từ cửa dưới với các bộ bài rogue độc lạ.',
  },
  {
    name: 'Yusei Lê',
    nickname: 'Stardust',
    challonge_username: 'yusei_le',
    bio: 'Bậc thầy combo Synchro với tỉ lệ thắng game 1 cực cao.',
  },
  {
    name: 'Jaden Hoàng',
    nickname: 'HERO',
    challonge_username: 'jaden_hoang',
    bio: 'Trung thành với Elemental HERO và Fusion OTK.',
  },
  {
    name: 'Jack Võ',
    nickname: 'Archfiend',
    challonge_username: 'jack_vo',
    bio: 'Lối đánh tấn công áp đảo, ưu tiên phá bàn nhanh.',
  },
  {
    name: 'Akiza Đặng',
    nickname: 'BlackRose',
    challonge_username: 'akiza_dang',
    bio: 'Thiên về kiểm soát bàn đấu và bẫy ngược chiến thuật.',
  },
  {
    name: 'Zane Bùi',
    nickname: 'CyberDragon',
    challonge_username: 'zane_bui',
    bio: 'Chuyên trị going-second OTK bằng Cyber Dragon.',
  },
];

// Each pairing is [playerAIndex, playerBIndex, outcomeForA]
// outcomeForA: 'win' | 'draw' | 'loss'
type PairMatch = [number, number, 'win' | 'draw' | 'loss'];

const TOURNAMENT_1_ROUNDS: PairMatch[][] = [
  // Round 1
  [
    [0, 7, 'win'],
    [1, 6, 'win'],
    [2, 5, 'loss'],
    [3, 4, 'win'],
  ],
  // Round 2
  [
    [0, 3, 'win'],
    [1, 5, 'win'],
    [2, 7, 'win'],
    [4, 6, 'draw'],
  ],
  // Round 3
  [
    [0, 1, 'win'],
    [3, 5, 'win'],
    [2, 4, 'win'],
    [6, 7, 'loss'],
  ],
  // Round 4
  [
    [0, 5, 'win'],
    [1, 3, 'draw'],
    [2, 6, 'win'],
    [4, 7, 'win'],
  ],
];

const TOURNAMENT_2_ROUNDS: PairMatch[][] = [
  // Round 1
  [
    [0, 6, 'win'],
    [1, 4, 'win'],
    [3, 7, 'win'],
    [2, 5, 'draw'],
  ],
  // Round 2
  [
    [0, 3, 'draw'],
    [1, 2, 'win'],
    [5, 6, 'win'],
    [4, 7, 'loss'],
  ],
  // Round 3
  [
    [1, 0, 'win'],
    [3, 5, 'win'],
    [7, 2, 'win'],
    [4, 6, 'win'],
  ],
];

const TOURNAMENT_3_ROUNDS: PairMatch[][] = [
  // Round 1
  [
    [0, 5, 'win'],
    [1, 7, 'win'],
    [3, 2, 'win'],
    [4, 6, 'loss'],
  ],
  // Round 2
  [
    [0, 1, 'draw'],
    [3, 6, 'win'],
    [2, 4, 'win'],
    [5, 7, 'win'],
  ],
  // Round 3
  [
    [0, 3, 'win'],
    [1, 5, 'win'],
    [6, 2, 'loss'],
    [7, 4, 'win'],
  ],
];

export async function ensureDefaultFormats(strapi: any) {
  const defaults = [
    {
      name: 'EDISON',
      slug: 'edison',
      short_label: 'EDI',
      color: 'cyan',
      icon_url: '/images/formats/edison-dandy.webp',
      sort_order: 1,
      is_active: true,
    },
    {
      name: 'HAT',
      slug: 'hat',
      short_label: 'HAT',
      color: 'purple',
      icon_url: '/images/formats/hat-morall.webp',
      sort_order: 2,
      is_active: true,
    },
  ];

  const existing = await strapi.documents('api::tournament-format.tournament-format').findMany({
    limit: 200,
  });
  const bySlug = new Set(existing.map((f: any) => String(f.slug || '').toLowerCase()));

  let created = 0;
  for (const item of defaults) {
    if (!bySlug.has(item.slug)) {
      await strapi.documents('api::tournament-format.tournament-format').create({
        data: item,
      });
      created += 1;
    }
  }
  if (created > 0) {
    strapi.log.info(`[bootstrap] Đã khởi tạo ${created} format mặc định (EDISON, HAT).`);
  }
  return created;
}

export async function backfillTournamentTiers(strapi: any) {
  const allTournaments = await strapi.documents('api::tournament.tournament').findMany({
    limit: 500,
  });

  let updatedTierCount = 0;
  let updatedFormatCount = 0;

  for (const t of allTournaments) {
    const patch: Record<string, any> = {};
    if (!t.tier) {
      patch.tier = 'weekly';
      updatedTierCount += 1;
    }
    if (!t.format) {
      patch.format = 'edison';
      updatedFormatCount += 1;
    }
    if (Object.keys(patch).length > 0) {
      await strapi.documents('api::tournament.tournament').update({
        documentId: t.documentId,
        data: patch,
      });
    }
  }

  if (updatedTierCount > 0 || updatedFormatCount > 0) {
    strapi.log.info(
      `[bootstrap] Đã backfill mặc định cho giải đấu (tier: ${updatedTierCount}, format: ${updatedFormatCount}).`
    );
  }
  return updatedTierCount + updatedFormatCount;
}

async function insertRoundMatches(
  strapi: any,
  tournamentDocId: string,
  players: any[],
  rounds: PairMatch[][],
  rule: { win: number; draw: number; loss: number }
) {
  let count = 0;
  for (let rIdx = 0; rIdx < rounds.length; rIdx++) {
    const roundNumber = rIdx + 1;
    const matches = rounds[rIdx];

    for (const [aIdx, bIdx, outcomeA] of matches) {
      const playerA = players[aIdx];
      const playerB = players[bIdx];
      const outcomeB: 'win' | 'draw' | 'loss' =
        outcomeA === 'win' ? 'loss' : outcomeA === 'loss' ? 'win' : 'draw';

      await strapi.documents('api::round-score.round-score').create({
        data: {
          tournament: tournamentDocId,
          player: playerA.documentId,
          round_number: roundNumber,
          result: outcomeA,
          points: rule[outcomeA],
          opponent_name: playerB.name,
          note: `Match Round ${roundNumber}`,
        },
      });

      await strapi.documents('api::round-score.round-score').create({
        data: {
          tournament: tournamentDocId,
          player: playerB.documentId,
          round_number: roundNumber,
          result: outcomeB,
          points: rule[outcomeB],
          opponent_name: playerA.name,
          note: `Match Round ${roundNumber}`,
        },
      });

      count += 2;
    }
  }
  return count;
}

export async function seedDatabase(strapi: any) {
  if (process.env.AUTO_SEED !== 'true') {
    return false;
  }
  const existingSeasons = await strapi.documents('api::season.season').findMany({
    limit: 1,
  });

  if (existingSeasons.length > 0) {
    strapi.log.info('[seed] Cơ sở dữ liệu đã có mùa giải, bỏ qua seed dữ liệu mẫu.');
    return false;
  }

  strapi.log.info('[seed] Đang tạo dữ liệu mẫu Mahado Tournament Score...');

  const season = await strapi.documents('api::season.season').create({
    data: {
      name: 'Season 1 - 2027',
      slug: 'season-1-2027',
      start_date: '2027-01-01T19:00:00.000Z',
      end_date: '2027-03-31T23:59:59.000Z',
      status: 'active',
      description:
        'Mùa giải mở màn năm 2027 của cộng đồng Mahado Yu-Gi-Oh! Tổng hợp điểm từ các giải Weekly & Monthly.',
    },
  });

  const players: any[] = [];
  for (const data of SAMPLE_PLAYERS) {
    const existing = await strapi.documents('api::player.player').findMany({
      filters: { name: data.name },
      limit: 1,
    });
    if (existing.length > 0) {
      players.push(existing[0]);
    } else {
      const created = await strapi.documents('api::player.player').create({
        data,
      });
      players.push(created);
    }
  }

  const rule1 = {
    ...DEFAULT_SCORING_RULE,
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    top4_bonus: 1,
    top8_bonus: 0.5,
  };

  const rule2 = {
    ...DEFAULT_SCORING_RULE,
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    top4_bonus: 0,
    top8_bonus: 0,
  };

  const t1 = await strapi.documents('api::tournament.tournament').create({
    data: {
      name: 'Mahado Weekly #1 - New Year Cup',
      slug: 'mahado-weekly-1-new-year-cup',
      challonge_url: 'https://challonge.com/mahado_weekly_01',
      challonge_slug: 'mahado_weekly_01',
      start_date: '2027-01-05T19:00:00.000Z',
      status: 'completed',
      tier: 'weekly',
      format: 'edison',
      total_rounds: 4,
      scoring_rule: rule1,
      season: season.documentId,
    },
  });

  const t2 = await strapi.documents('api::tournament.tournament').create({
    data: {
      name: 'Mahado Weekly #2 - Shadow Duel',
      slug: 'mahado-weekly-2-shadow-duel',
      challonge_url: 'https://challonge.com/mahado_weekly_02',
      challonge_slug: 'mahado_weekly_02',
      start_date: '2027-01-12T19:00:00.000Z',
      status: 'ongoing',
      tier: 'weekly',
      format: 'hat',
      total_rounds: 3,
      scoring_rule: rule2,
      season: season.documentId,
    },
  });

  const rule3 = {
    ...DEFAULT_SCORING_RULE,
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    top4_bonus: 2,
    top8_bonus: 1,
  };

  const rule4 = {
    ...DEFAULT_SCORING_RULE,
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    top4_bonus: 3,
    top8_bonus: 1.5,
  };

  const t3 = await strapi.documents('api::tournament.tournament').create({
    data: {
      name: "Mahado Monthly Cup #1 - Dragon's Roar",
      slug: 'mahado-monthly-cup-1-dragons-roar',
      challonge_url: 'https://challonge.com/mahado_monthly_01',
      challonge_slug: 'mahado_monthly_01',
      start_date: '2027-01-26T19:00:00.000Z',
      status: 'completed',
      tier: 'monthly',
      format: 'hat',
      total_rounds: 3,
      scoring_rule: rule3,
      season: season.documentId,
    },
  });

  await strapi.documents('api::tournament.tournament').create({
    data: {
      name: 'Mahado Championship Qualifier',
      slug: 'mahado-championship-qualifier',
      challonge_url: 'https://challonge.com/mahado_major_q1',
      challonge_slug: 'mahado_major_q1',
      start_date: '2027-02-20T13:00:00.000Z',
      status: 'upcoming',
      tier: 'major',
      format: 'edison',
      total_rounds: 5,
      scoring_rule: rule4,
      season: season.documentId,
    },
  });

  const scores1 = await insertRoundMatches(strapi, t1.documentId, players, TOURNAMENT_1_ROUNDS, rule1);
  const scores2 = await insertRoundMatches(strapi, t2.documentId, players, TOURNAMENT_2_ROUNDS, rule2);
  const scores3 = await insertRoundMatches(strapi, t3.documentId, players, TOURNAMENT_3_ROUNDS, rule3);

  // Optionally create an admin user when explicit env credentials are provided
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  const adminUsername = process.env.SEED_ADMIN_USERNAME?.trim() || 'tournament_admin';

  if (adminEmail && adminPassword) {
    const existingUser = await strapi
      .query('plugin::users-permissions.user')
      .findOne({ where: { email: adminEmail } });

    if (!existingUser) {
      const adminRole = await strapi
        .query('plugin::users-permissions.role')
        .findOne({ where: { type: 'tournament_admin' } });

      const roleId = adminRole?.id;
      if (roleId) {
        await strapi.plugin('users-permissions').service('user').add({
          username: adminUsername,
          email: adminEmail,
          password: adminPassword,
          provider: 'local',
          confirmed: true,
          blocked: false,
          role: roleId,
        });
        strapi.log.info(`[seed] Đã tạo tài khoản tournament_admin: ${adminEmail}`);
      }
    }
  }

  strapi.log.info(
    `[seed] Hoàn tất! 1 mùa giải, 4 giải đấu, ${players.length} người chơi, ${scores1 + scores2 + scores3} bản ghi điểm.`
  );
  return true;
}
