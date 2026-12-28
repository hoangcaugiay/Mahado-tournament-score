<template>
  <ClientOnly>
    <div ref="containerRef" class="relative">
      <button
        type="button"
        class="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-ink transition-colors duration-150 hover:bg-elevated"
        aria-haspopup="listbox"
        :aria-expanded="open"
        :title="currentOption.label"
        :aria-label="currentOption.label"
        @click="open = !open"
      >
        <component :is="currentOption.icon" class="h-4 w-4" :class="currentOption.iconClass" />
        <ChevronDown
          class="h-3 w-3 text-muted transition-transform duration-200"
          :class="{ 'rotate-180': open }"
        />
      </button>

      <Transition name="dropdown-pop">
        <div
          v-if="open"
          class="absolute right-0 z-50 mt-2 flex flex-col gap-1 origin-top-right rounded-lg border border-line bg-surface p-1 shadow-lg"
          role="listbox"
          aria-label="Chọn giao diện"
        >
          <button
            v-for="opt in options"
            :key="opt.value"
            type="button"
            role="option"
            :aria-selected="preference === opt.value"
            :aria-label="opt.label"
            :title="opt.label"
            class="grid h-8 w-8 place-items-center rounded-md transition-colors duration-150"
            :class="
              preference === opt.value
                ? opt.activeClass
                : 'text-muted hover:bg-elevated hover:text-ink'
            "
            @click="selectMode(opt.value)"
          >
            <component :is="opt.icon" class="h-4 w-4" />
          </button>
        </div>
      </Transition>
    </div>

    <template #fallback>
      <div class="h-8 w-12 rounded-lg border border-line bg-surface"></div>
    </template>
  </ClientOnly>
</template>

<script setup lang="ts">
import { ChevronDown, Monitor, Moon, Sun } from 'lucide-vue-next';
import type { ColorModePreference } from '~/composables/useColorMode';

const { preference, setPreference } = useColorMode();
const open = ref(false);
const containerRef = ref<HTMLElement | null>(null);

const options: Array<{
  value: ColorModePreference;
  label: string;
  icon: any;
  iconClass: string;
  activeClass: string;
}> = [
  {
    value: 'light',
    label: 'Giao diện sáng',
    icon: Sun,
    iconClass: 'text-gold',
    activeClass: 'bg-gold text-white dark:text-zinc-950',
  },
  {
    value: 'dark',
    label: 'Giao diện tối',
    icon: Moon,
    iconClass: 'text-accent',
    activeClass: 'bg-accent text-white dark:text-zinc-950',
  },
  {
    value: 'system',
    label: 'Theo hệ thống',
    icon: Monitor,
    iconClass: 'text-win',
    activeClass: 'bg-win text-white dark:text-zinc-950',
  },
];

const currentOption = computed(
  () => options.find((o) => o.value === preference.value) || options[1]
);

function selectMode(mode: ColorModePreference) {
  setPreference(mode);
  open.value = false;
}

function handleClickOutside(event: MouseEvent) {
  if (!open.value) return;
  if (containerRef.value && !containerRef.value.contains(event.target as Node)) {
    open.value = false;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    open.value = false;
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside);
  document.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside);
  document.removeEventListener('keydown', handleKeydown);
});
</script>
