export default {
  routes: [
    {
      method: 'POST',
      path: '/tournaments/preview-challonge',
      handler: 'api::tournament.tournament.previewChallonge',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/tournaments/import-schedule',
      handler: 'api::tournament.tournament.importSchedule',
      config: {
        policies: [],
        middlewares: [],
      },
    },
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
