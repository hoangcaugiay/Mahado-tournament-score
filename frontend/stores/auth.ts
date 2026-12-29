import { defineStore } from 'pinia';
import type { AuthUser } from '~/types';
import { isTournamentAdmin } from '~/utils/auth';

const TOKEN_COOKIE = 'mahado_jwt';
const USER_COOKIE = 'mahado_user';
const REMEMBER_COOKIE = 'mahado_remember';
const SAVED_IDENTIFIER_KEY = 'mahado_login_identifier';
const REMEMBER_MAX_AGE = 60 * 60 * 24 * 30; // 30 ngay

export const useAuthStore = defineStore('auth', () => {
  const rememberCookie = useCookie<boolean>(REMEMBER_COOKIE, {
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
    default: () => true,
  });

  const cookieLifetimeOptions = computed(() =>
    rememberCookie.value ? { maxAge: REMEMBER_MAX_AGE } : {}
  );

  const tokenCookie = useCookie<string | null>(TOKEN_COOKIE, {
    ...(rememberCookie.value ? { maxAge: REMEMBER_MAX_AGE } : {}),
    sameSite: 'lax',
    path: '/',
    default: () => null,
  });

  const userCookie = useCookie<AuthUser | null>(USER_COOKIE, {
    ...(rememberCookie.value ? { maxAge: REMEMBER_MAX_AGE } : {}),
    sameSite: 'lax',
    path: '/',
    default: () => null,
  });

  const token = computed(() => tokenCookie.value);
  const user = computed(() => userCookie.value);
  const rememberMe = computed(() => Boolean(rememberCookie.value));
  const isAuthenticated = computed(() => Boolean(tokenCookie.value));
  const isAdmin = computed(() => isTournamentAdmin(userCookie.value));
  const verifiedSession = ref(false);

  function persistBrowserCookie(name: string, serializedValue: string, remember: boolean) {
    if (!import.meta.client || typeof document === 'undefined') return;
    const maxAgeAttr = remember ? `; Max-Age=${REMEMBER_MAX_AGE}` : '';
    document.cookie = `${name}=${encodeURIComponent(serializedValue)}; Path=/; SameSite=Lax${maxAgeAttr}`;
  }

  function setSession(jwt: string, authUser: AuthUser, remember = rememberCookie.value) {
    rememberCookie.value = remember;
    tokenCookie.value = jwt;
    userCookie.value = authUser;
    persistBrowserCookie(TOKEN_COOKIE, jwt, remember);
    persistBrowserCookie(USER_COOKIE, JSON.stringify(authUser), remember);
    verifiedSession.value = true;
  }

  function clearSession() {
    tokenCookie.value = null;
    userCookie.value = null;
    verifiedSession.value = false;
  }

  async function login(identifier: string, password: string, remember = true) {
    const config = useRuntimeConfig();
    const apiBase = String(config.public.apiBase || 'http://localhost:1337').replace(/\/+$/, '');

    const res = await $fetch<{ jwt: string; user: AuthUser }>(`${apiBase}/api/auth/local`, {
      method: 'POST',
      body: { identifier, password },
    });

    rememberCookie.value = remember;
    tokenCookie.value = res.jwt;
    persistBrowserCookie(TOKEN_COOKIE, res.jwt, remember);

    const me = await fetchMe();
    if (!me) {
      clearSession();
      throw new Error('Không thể tải thông tin phân quyền tài khoản.');
    }

    persistBrowserCookie(USER_COOKIE, JSON.stringify(me), remember);
    if (import.meta.client && typeof localStorage !== 'undefined') {
      if (remember) {
        localStorage.setItem(SAVED_IDENTIFIER_KEY, identifier);
      } else {
        localStorage.removeItem(SAVED_IDENTIFIER_KEY);
      }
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
      persistBrowserCookie(USER_COOKIE, JSON.stringify(me), Boolean(rememberCookie.value));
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
    rememberMe,
    cookieLifetimeOptions,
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
