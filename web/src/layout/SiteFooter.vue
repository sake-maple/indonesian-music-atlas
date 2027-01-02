<script setup lang="ts">
import { computed } from 'vue';
import { words, start } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const month = computed(() => start.value?.month && words.value.month(start.value.month));
</script>

<template>
  <p class="small">
    {{ words.source }}<a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a
    ><template v-if="month">, {{ month }}</template
    >{{ words.sourceMore }}<a :href="local('/duplicates')">{{ words.duplicates }}</a
    >.
    <template v-if="start?.news"
      ><a :href="local('/new')">{{ words.newThisMonth }}</a
      >. </template
    ><a :href="local('/on-this-day')">{{ words.onThisDay }}</a
    >. <a :href="local('/about')">{{ words.about }}</a>. <a :href="local('/contact')">{{ words.contact }}</a>.
    <a :href="local('/how-it-was-built')">{{ words.built }}</a>.
    {{ words.notDiscogs }}
  </p>
</template>
