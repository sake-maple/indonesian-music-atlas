<script setup lang="ts">
import type { Credit } from './graph.ts';
defineProps<{ list: Credit[] }>();
</script>

<template>
  <template v-for="(c, i) in list" :key="i">{{ i ? ', ' : '' }}<a v-if="c.artistId" class="name" :href="`#/artist/${c.artistId}`">{{ c.name }}</a><template v-else>{{ c.name }}</template></template>
</template>
