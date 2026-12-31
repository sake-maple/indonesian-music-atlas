<script setup lang="ts">
// A page that can't open: why, and what to do now.
import { MISSING } from '../lib/api.ts';
import { tries } from '../state/atlas.ts';

defineProps<{ text: string }>();
</script>

<template>
  <section class="trouble" role="alert">
    <h2>{{ text === MISSING ? text : "This side won't play" }}</h2>
    <p v-if="text === MISSING">
      The link may be old or mistyped. Search for a name above, or <a href="#/explore">start from the opening page</a>.
    </p>
    <template v-else>
      <p>{{ text }}</p>
      <button class="go" @click="tries++">Try again</button>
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
