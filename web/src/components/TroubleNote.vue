<script setup lang="ts">
// A page that can't open: why, and what to do now.
import { MISSING } from '../lib/api.ts';
import { words, tries } from '../state/atlas.ts';
import { local } from '../state/address.ts';

defineProps<{ text: string }>();
</script>

<template>
  <section class="trouble" role="alert">
    <h2>{{ text === MISSING ? words.missing : words.broken }}</h2>
    <p v-if="text === MISSING">
      {{ words.missingWhy }}<a :href="local('/')">{{ words.missingStart }}</a
      >.
    </p>
    <template v-else>
      <p>{{ words.down }}</p>
      <button class="go" @click="tries++">{{ words.again }}</button>
    </template>
  </section>
</template>

<style>
.trouble {
  padding: 24px;
  border-radius: 6px;
  background: var(--card);
  color: var(--ink);
}

.panel:not(.full) .trouble {
  padding: 0;
}

.panel .trouble h2 {
  margin-top: 0;
}
</style>
