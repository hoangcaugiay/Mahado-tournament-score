export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt', '@nuxtjs/tailwindcss'],
  css: ['~/assets/css/main.css'],
  tailwindcss: {
    cssPath: '~/assets/css/main.css',
    configPath: 'tailwind.config.ts',
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://localhost:1337',
    },
  },
  app: {
    head: {
      title: 'Mahado Tournament Score — Bảng Xếp Hạng Yu-Gi-Oh!',
      htmlAttrs: {
        lang: 'vi',
        class: 'dark',
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Hệ thống quản lý giải đấu và bảng xếp hạng điểm Yu-Gi-Oh! theo mùa giải — Mahado Tournament Score.',
        },
        { name: 'theme-color', content: '#2C2F33' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        {
          rel: 'preconnect',
          href: 'https://fonts.gstatic.com',
          crossorigin: '',
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap',
        },
      ],
      script: [
        {
          tagPosition: 'head',
          innerHTML: `(function(){try{var k='mahado-color-mode';var m=localStorage.getItem(k)||'dark';var d=m==='system'?window.matchMedia('(prefers-color-scheme: dark)').matches:m==='dark';var r=document.documentElement;r.classList.toggle('dark',d);r.classList.toggle('light',!d);r.style.colorScheme=d?'dark':'light';var meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',d?'#2C2F33':'#F4F5F7');}catch(e){}})();`,
        },
      ],
    },
  },
  typescript: {
    strict: false,
    shim: false,
  },
});
