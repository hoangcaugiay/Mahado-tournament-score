export default {
  routes: [
    {
      method: 'GET',
      path: '/players/:id/history',
      handler: 'api::player.player.history',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
