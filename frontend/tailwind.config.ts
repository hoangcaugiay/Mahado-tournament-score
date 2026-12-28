import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: [
    './components/**/*.{js,vue,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './plugins/**/*.{js,ts}',
    './app.vue',
    './error.vue',
  ],
  theme: {
    extend: {
      backgroundColor: {
        base: 'rgb(var(--bg-base) / <alpha-value>)',
        sidebar: 'rgb(var(--bg-sidebar) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        elevated: 'rgb(var(--bg-elevated) / <alpha-value>)',
      },
      colors: {
        ink: 'rgb(var(--text-primary) / <alpha-value>)',
        'ink-soft': 'rgb(var(--text-secondary) / <alpha-value>)',
        muted: 'rgb(var(--text-muted) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        'accent-hover': 'rgb(var(--accent-hover) / <alpha-value>)',
        gold: 'rgb(var(--gold) / <alpha-value>)',
        silver: 'rgb(var(--silver) / <alpha-value>)',
        bronze: 'rgb(var(--bronze) / <alpha-value>)',
        win: 'rgb(var(--win) / <alpha-value>)',
        draw: 'rgb(var(--draw) / <alpha-value>)',
        loss: 'rgb(var(--loss) / <alpha-value>)',
        line: 'var(--border-line)',
        'line-strong': 'var(--border-strong)',
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
