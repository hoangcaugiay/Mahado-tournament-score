<template>
  <div></div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: [
    () => navigateTo('/calendar', { replace: true }),
  ],
});
</script>
