export default {
  routes: [
    {
      method: 'POST',
      path: '/tournaments/:id/import-challonge',
      handler: 'api::tournament.tournament.importChallonge',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
