<script setup lang="ts">
import BrowseLists from '../components/BrowseLists.vue';
import type { Whole } from '../../../src/whole.ts';

defineProps<{ whole: Whole }>();
</script>

<template>
  <h2>{{ whole.acts.length.toLocaleString('en') }} acts, one map</h2>
  <p>{{ whole.connected.toLocaleString('en') }} of them connect through the records and people they share. Each dot is an act, and bigger dots have more records. Zoom in for more names, or open one to see its records.</p>
  <BrowseLists />
</template>
