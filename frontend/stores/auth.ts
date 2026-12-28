import { defineStore } from 'pinia';
import type { AuthUser } from '~/types';
import { isTournamentAdmin } from '~/utils/auth';

const TOKEN_COOKIE = 'mahado_jwt';
const USER_COOKIE = 'mahado_user';

export const useAuthStore = defineStore('auth', () => {
  const tokenCookie = useCookie<string | null>(TOKEN_COOKIE, {
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
    path: '/',
    default: () => null,
  });

  const userCookie = useCookie<AuthUser | null>(USER_COOKIE, {
    maxAge: 60 * 60 * 24 * 7,
    sameSite: 'lax',
    path: '/',
    default: () => null,
  });

  const token = computed(() => tokenCookie.value);
  const user = computed(() => userCookie.value);
  const isAuthenticated = computed(() => Boolean(tokenCookie.value));
  const isAdmin = computed(() => isTournamentAdmin(userCookie.value));
  const verifiedSession = ref(false);

  function setSession(jwt: string, authUser: AuthUser) {
    tokenCookie.value = jwt;
    userCookie.value = authUser;
    verifiedSession.value = true;
  }

  function clearSession() {
    tokenCookie.value = null;
    userCookie.value = null;
    verifiedSession.value = false;
  }

  async function login(identifier: string, password: string) {
    const config = useRuntimeConfig();
    const apiBase = String(config.public.apiBase || 'http://localhost:1337').replace(/\/+$/, '');

    const res = await $fetch<{ jwt: string; user: AuthUser }>(`${apiBase}/api/auth/local`, {
      method: 'POST',
      body: { identifier, password },
    });

    tokenCookie.value = res.jwt;
    const me = await fetchMe();
    if (!me) {
      clearSession();
      throw new Error('Không thể tải thông tin phân quyền tài khoản.');
    }
    return { jwt: res.jwt, user: me };
  }

  async function fetchMe() {
    if (!tokenCookie.value) {
      verifiedSession.value = false;
      return null;
    }
    const config = useRuntimeConfig();
    const apiBase = String(config.public.apiBase || 'http://localhost:1337').replace(/\/+$/, '');

    try {
      const me = await $fetch<AuthUser>(`${apiBase}/api/users/me?populate=role`, {
        headers: {
          Authorization: `Bearer ${tokenCookie.value}`,
        },
      });
      userCookie.value = me;
      verifiedSession.value = true;
      return me;
    } catch {
      clearSession();
      return null;
    }
  }

  function logout() {
    clearSession();
  }

  return {
    token,
    user,
    isAuthenticated,
    isAdmin,
    verifiedSession,
    setSession,
    clearSession,
    login,
    fetchMe,
    logout,
  };
});
