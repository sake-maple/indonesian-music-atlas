<script setup lang="ts">
import { computed } from 'vue';
import { monthName } from '../lib/words.ts';
import { start } from '../state/atlas.ts';

const month = computed(() => start.value?.month && monthName(start.value.month));
</script>

<template>
  <p class="small">
    Credits come from <a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a
    ><template v-if="month">, {{ month }}</template
    >, plus a few unverified ones added by hand. Not complete. <a href="/duplicates">Possible duplicates</a>.
    <template v-if="start?.news"><a href="/new">New this month</a>. </template><a href="/on-this-day">On this day</a>.
    <a href="/about">About</a>. <a href="/how-it-was-built">How it was built</a>. Not affiliated with, sponsored or
    endorsed by Discogs.
  </p>
</template>
