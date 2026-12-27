<template>
  <div class="flex min-h-screen flex-col bg-base text-ink">
    <Navbar />
    <main class="mx-auto w-full max-w-[1280px] flex-1 px-4 py-7 sm:px-6 lg:px-8 lg:py-9">
      <slot />
    </main>
    <footer class="mt-8 border-t border-line">
      <div
        class="mx-auto flex max-w-[1280px] flex-col gap-1 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"
      >
        <span class="font-medium">Mahado Tournament Score</span>
        <span>Hệ thống quản lý &amp; xếp hạng giải đấu Yu-Gi-Oh!</span>
      </div>
    </footer>
  </div>
</template>
