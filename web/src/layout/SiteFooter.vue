<script setup lang="ts">
import { computed } from 'vue';
import { frame, start } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const month = computed(() => start.value?.month && frame.value.month(start.value.month));
</script>

<template>
  <p class="small" :lang="frame.lang">
    {{ frame.source }}<a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a
    ><template v-if="month">, {{ month }}</template
    >{{ frame.sourceMore }}<a :href="local('/duplicates')">{{ frame.duplicates }}</a
    >.
    <template v-if="start?.news"
      ><a :href="local('/new')">{{ frame.newThisMonth }}</a
      >. </template
    ><a :href="local('/on-this-day')">{{ frame.onThisDay }}</a
    >. <a :href="local('/about')">{{ frame.about }}</a>. <a :href="local('/how-it-was-built')">{{ frame.built }}</a>.
    {{ frame.notDiscogs }}
  </p>
</template>
