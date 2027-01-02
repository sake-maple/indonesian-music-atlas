<script setup lang="ts">
// A page that can't open: why, and what to do now.
import { MISSING } from '../lib/api.ts';
import { frame, tries } from '../state/atlas.ts';
import { local } from '../state/address.ts';

defineProps<{ text: string }>();
</script>

<template>
  <section class="trouble" role="alert">
    <h2>{{ text === MISSING ? frame.missing : frame.broken }}</h2>
    <p v-if="text === MISSING">
      {{ frame.missingWhy }}<a :href="local('/')">{{ frame.missingStart }}</a
      >.
    </p>
    <template v-else>
      <p>{{ frame.down }}</p>
      <button class="go" @click="tries++">{{ frame.again }}</button>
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
