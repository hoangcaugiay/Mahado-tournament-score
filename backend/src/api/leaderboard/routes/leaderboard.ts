export default {
  routes: [
    {
      method: 'GET',
      path: '/leaderboard',
      handler: 'api::leaderboard.leaderboard.index',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/leaderboard/import',
      handler: 'api::leaderboard.leaderboard.importLeaderboard',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'GET',
      path: '/sync-version',
      handler: 'api::leaderboard.leaderboard.syncVersion',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
