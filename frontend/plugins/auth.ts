import { useAuthStore } from '~/stores/auth';

export default defineNuxtPlugin(async () => {
  const auth = useAuthStore();
  if (import.meta.client && auth.token && !auth.user) {
    await auth.fetchMe();
  }
});
