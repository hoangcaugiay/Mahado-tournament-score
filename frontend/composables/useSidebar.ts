export function useSidebar() {
  const isOpen = useState<boolean>('mahado-sidebar-open', () => true);
  const indicatorTop = useState<number>('mahado-sidebar-indicator-top', () => 0);
  const indicatorHeight = useState<number>('mahado-sidebar-indicator-height', () => 44);

  function toggle() {
    isOpen.value = !isOpen.value;
  }

  function open() {
    isOpen.value = true;
  }

  function close() {
    isOpen.value = false;
  }

  return {
    isOpen,
    indicatorTop,
    indicatorHeight,
    toggle,
    open,
    close,
  };
}
