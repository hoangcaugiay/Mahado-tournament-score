export default {
  routes: [
    {
      method: 'POST',
      path: '/round-scores/bulk',
      handler: 'api::round-score.round-score.bulkUpsert',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
