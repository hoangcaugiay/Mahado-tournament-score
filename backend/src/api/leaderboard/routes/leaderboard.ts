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
  ],
};
