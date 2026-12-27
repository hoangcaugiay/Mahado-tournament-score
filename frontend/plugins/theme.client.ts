export default defineNuxtPlugin(() => {
  const colorMode = useColorMode();
  colorMode.syncFromStorage();

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => colorMode.syncSystemChange();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', handler);
    } else if (typeof media.addListener === 'function') {
      media.addListener(handler);
    }
  }
});
