import { defineStore } from 'pinia';
import type { FormatColorPreset, TournamentFormatItem } from '~/types';
import {
  formatIconSrc,
  formatLabel,
  formatShortLetter,
  getFormatColorPalette,
  normalizeTournamentFormat,
} from '~/utils/format';

const DEFAULT_BUILTIN_FORMATS: TournamentFormatItem[] = [
  {
    id: 1,
    documentId: 'builtin-edison',
    name: 'EDISON',
    slug: 'edison',
    short_label: 'EDI',
    color: 'cyan',
    icon: null,
    icon_url: '/images/formats/edison-dandy.webp',
    sort_order: 1,
    is_active: true,
  },
  {
    id: 2,
    documentId: 'builtin-hat',
    name: 'HAT',
    slug: 'hat',
    short_label: 'HAT',
    color: 'purple',
    icon: null,
    icon_url: '/images/formats/hat-morall.webp',
    sort_order: 2,
    is_active: true,
  },
];

export const useFormatsStore = defineStore('formats', () => {
  const formats = ref<TournamentFormatItem[]>([...DEFAULT_BUILTIN_FORMATS]);
  const loaded = ref(false);
  const loading = ref(false);
  let inflightFetch: Promise<TournamentFormatItem[]> | null = null;

  const activeFormats = computed(() =>
    formats.value.filter((f) => f.is_active !== false)
  );

  function getFormatBySlug(slug?: string | null): TournamentFormatItem | undefined {
    const key = normalizeTournamentFormat(slug);
    return formats.value.find((f) => normalizeTournamentFormat(f.slug) === key);
  }

  function getFormatColor(slug?: string | null): FormatColorPreset {
    const meta = getFormatBySlug(slug);
    if (meta?.color) return meta.color as FormatColorPreset;
    return normalizeTournamentFormat(slug) === 'hat' ? 'purple' : 'cyan';
  }

  function getFormatPalette(slug?: string | null) {
    return getFormatColorPalette(getFormatColor(slug));
  }

  function getFormatDisplayName(slug?: string | null): string {
    const meta = getFormatBySlug(slug);
    if (meta?.name) return meta.name;
    return formatLabel(slug);
  }

  function getFormatShortLabel(slug?: string | null): string {
    const meta = getFormatBySlug(slug);
    if (meta?.short_label) return meta.short_label;
    if (meta?.name) return meta.name.slice(0, 4).toUpperCase();
    return formatShortLetter(slug);
  }

  function getFormatIconUrl(slug?: string | null): string | null {
    const key = normalizeTournamentFormat(slug);
    const meta = getFormatBySlug(key);
    const api = useApi();

    if (meta?.icon?.url) {
      return api.getMediaUrl(meta.icon.url);
    }
    if (meta?.icon_url) {
      return meta.icon_url.startsWith('/') ? meta.icon_url : api.getMediaUrl(meta.icon_url);
    }
    const builtin = formatIconSrc(key);
    return builtin || null;
  }

  async function fetchFormats(force = false): Promise<TournamentFormatItem[]> {
    if (loaded.value && !force) return formats.value;
    if (inflightFetch && !force) return inflightFetch;

    loading.value = true;
    const api = useApi();
    inflightFetch = api
      .getTournamentFormats()
      .then((res) => {
        if (res.data && res.data.length > 0) {
          formats.value = res.data;
        }
        loaded.value = true;
        return formats.value;
      })
      .finally(() => {
        loading.value = false;
        inflightFetch = null;
      });

    return inflightFetch;
  }

  async function createFormat(payload: {
    name: string;
    slug?: string;
    short_label?: string | null;
    color?: FormatColorPreset | string;
    icon?: number | null;
    icon_url?: string | null;
    sort_order?: number;
    is_active?: boolean;
  }) {
    const api = useApi();
    const res = await api.createTournamentFormat(payload);
    await fetchFormats(true);
    return res.data;
  }

  async function updateFormat(
    documentId: string,
    payload: Partial<{
      name: string;
      slug: string;
      short_label: string | null;
      color: FormatColorPreset | string;
      icon: number | null;
      icon_url: string | null;
      sort_order: number;
      is_active: boolean;
    }>
  ) {
    const api = useApi();
    const res = await api.updateTournamentFormat(documentId, payload);
    await fetchFormats(true);
    return res.data;
  }

  async function deleteFormat(documentId: string) {
    const api = useApi();
    await api.deleteTournamentFormat(documentId);
    await fetchFormats(true);
  }

  return {
    formats,
    activeFormats,
    loaded,
    loading,
    getFormatBySlug,
    getFormatColor,
    getFormatPalette,
    getFormatDisplayName,
    getFormatShortLabel,
    getFormatIconUrl,
    fetchFormats,
    createFormat,
    updateFormat,
    deleteFormat,
  };
});
