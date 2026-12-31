<script setup lang="ts">
import { computed } from 'vue';
import { start } from '../state/atlas.ts';

const month = computed(
  () =>
    start.value?.month &&
    new Date(`${start.value.month}-01T00:00:00Z`).toLocaleDateString('en', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
);
</script>

<template>
  <p class="small">
    Credits come from <a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a
    ><template v-if="month">, {{ month }}</template
    >, plus a few unverified ones added by hand. Not complete. <a href="#/duplicates">Possible duplicates</a>.
    <a href="#/about">About</a>. <a href="#/how-it-was-built">How it was built</a>. Not affiliated with, sponsored or
    endorsed by Discogs.
  </p>
</template>
