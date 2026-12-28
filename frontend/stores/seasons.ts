import { defineStore } from 'pinia';
import type { Season } from '~/types';

export const useSeasonsStore = defineStore('seasons', () => {
  const seasons = ref<Season[]>([]);
  const selectedSeasonId = ref<string>('');
  const loading = ref(false);
  const loaded = ref(false);
  const explicitAllSeasons = ref(false);

  let inflightPromise: Promise<Season[]> | null = null;
  let fetchToken = 0;

  const selectedSeason = computed<Season | null>(() => {
    if (!selectedSeasonId.value) return seasons.value[0] || null;
    return (
      seasons.value.find((s) => s.documentId === selectedSeasonId.value) ||
      seasons.value[0] ||
      null
    );
  });

  function setSeasonsFromAdmin(list: Season[]) {
    const wasLoaded = loaded.value;
    seasons.value = list;
    loaded.value = true;

    const isValidSelection =
      Boolean(selectedSeasonId.value) &&
      seasons.value.some((s) => s.documentId === selectedSeasonId.value);

    if (!isValidSelection) {
      if (wasLoaded && selectedSeasonId.value === '' && explicitAllSeasons.value) {
        return;
      }
      const active = seasons.value.find((s) => s.status === 'active');
      selectedSeasonId.value = active?.documentId || seasons.value[0]?.documentId || '';
      explicitAllSeasons.value = false;
    }
  }

  async function fetchSeasons(force = false): Promise<Season[]> {
    if (loaded.value && !force) return seasons.value;
    if (inflightPromise && !force) return inflightPromise;

    const token = ++fetchToken;
    loading.value = true;
    const api = useApi();

    const promise = api
      .getSeasons()
      .then((res) => {
        if (token === fetchToken) {
          setSeasonsFromAdmin(res.data || []);
        }
        return seasons.value;
      })
      .finally(() => {
        if (token === fetchToken) {
          inflightPromise = null;
          loading.value = false;
        }
      });

    inflightPromise = promise;
    return promise;
  }

  function setSelectedSeason(documentId: string) {
    selectedSeasonId.value = documentId;
    explicitAllSeasons.value = documentId === '';
  }

  return {
    seasons,
    selectedSeasonId,
    selectedSeason,
    loading,
    loaded,
    fetchSeasons,
    setSeasonsFromAdmin,
    setSelectedSeason,
  };
});
