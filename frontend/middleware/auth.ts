import { useAuthStore } from '~/stores/auth';

export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore();

  if (!auth.isAuthenticated) {
    return navigateTo({
      path: '/admin/login',
      query: to.fullPath !== '/admin' ? { redirect: to.fullPath } : undefined,
    });
  }

  if (!auth.user) {
    const me = await auth.fetchMe();
    if (!me) {
      return navigateTo('/admin/login');
    }
  }
});
