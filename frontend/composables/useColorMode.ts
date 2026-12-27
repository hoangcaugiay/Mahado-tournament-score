export type ColorModePreference = 'light' | 'dark' | 'system';
export type ResolvedColorMode = 'light' | 'dark';

const STORAGE_KEY = 'mahado-color-mode';

function resolveMode(mode: ColorModePreference): ResolvedColorMode {
  if (mode === 'system') {
    if (import.meta.client && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  }
  return mode;
}

function applyModeToDom(resolved: ResolvedColorMode) {
  if (!import.meta.client) return;
  const root = document.documentElement;
  const isDark = resolved === 'dark';
  root.classList.toggle('dark', isDark);
  root.classList.toggle('light', !isDark);
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#2C2F33' : '#F4F5F7');
  }
}

export function useColorMode() {
  const preference = useState<ColorModePreference>('mahado-color-mode', () => 'dark');
  const resolved = useState<ResolvedColorMode>('mahado-color-mode-resolved', () => 'dark');

  function setPreference(mode: ColorModePreference) {
    preference.value = mode;
    const next = resolveMode(mode);
    resolved.value = next;
    if (import.meta.client) {
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
      applyModeToDom(next);
    }
  }

  function syncFromStorage() {
    if (!import.meta.client) return;
    let stored: ColorModePreference = 'dark';
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === 'light' || raw === 'dark' || raw === 'system') {
        stored = raw;
      }
    } catch {
      // Ignore storage access errors
    }
    preference.value = stored;
    const next = resolveMode(stored);
    resolved.value = next;
    applyModeToDom(next);
  }

  function syncSystemChange() {
    if (preference.value === 'system') {
      const next = resolveMode('system');
      resolved.value = next;
      applyModeToDom(next);
    }
  }

  return {
    preference,
    resolved,
    isDark: computed(() => resolved.value === 'dark'),
    setPreference,
    syncFromStorage,
    syncSystemChange,
  };
}
