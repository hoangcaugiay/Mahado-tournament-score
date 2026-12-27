import { defineStore } from 'pinia';
import type { Season } from '~/types';

export const useSeasonsStore = defineStore('seasons', () => {
  const seasons = ref<Season[]>([]);
  const selectedSeasonId = ref<string>('');
  const loading = ref(false);
  const loaded = ref(false);

  const selectedSeason = computed<Season | null>(() => {
    if (!selectedSeasonId.value) return seasons.value[0] || null;
    return (
      seasons.value.find((s) => s.documentId === selectedSeasonId.value) ||
      seasons.value[0] ||
      null
    );
  });

  async function fetchSeasons(force = false) {
    if (loaded.value && !force) return seasons.value;
    loading.value = true;
    try {
      const api = useApi();
      const res = await api.getSeasons();
      seasons.value = res.data || [];
      loaded.value = true;

      if (
        !selectedSeasonId.value ||
        !seasons.value.some((s) => s.documentId === selectedSeasonId.value)
      ) {
        const active = seasons.value.find((s) => s.status === 'active');
        selectedSeasonId.value = active?.documentId || seasons.value[0]?.documentId || '';
      }
      return seasons.value;
    } finally {
      loading.value = false;
    }
  }

  function setSelectedSeason(documentId: string) {
    selectedSeasonId.value = documentId;
  }

  return {
    seasons,
    selectedSeasonId,
    selectedSeason,
    loading,
    loaded,
    fetchSeasons,
    setSelectedSeason,
  };
});
