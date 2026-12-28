export default {
  routes: [
    {
      method: 'GET',
      path: '/admin-invites/candidates',
      handler: 'api::admin-invite.admin-invite.candidates',
      config: {
        policies: [],
        middlewares: [],
      },
    },
    {
      method: 'POST',
      path: '/admin-invites/invite',
      handler: 'api::admin-invite.admin-invite.invite',
      config: {
        policies: [],
        middlewares: [],
      },
    },
  ],
};
