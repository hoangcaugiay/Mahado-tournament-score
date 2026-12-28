import { useAuthStore } from '~/stores/auth';

export default defineNuxtPlugin(async () => {
  const auth = useAuthStore();
  if (import.meta.client && auth.token && (!auth.verifiedSession || !auth.user?.role)) {
    await auth.fetchMe();
  }
});
