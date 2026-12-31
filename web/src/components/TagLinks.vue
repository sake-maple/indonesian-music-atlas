<script setup lang="ts">
import { at, tagLink } from '../state/address.ts';

defineProps<{ genres?: string[]; styles?: string[] }>();
</script>

<template>
  <nav v-if="genres?.length || styles?.length" class="tags">
    <a
      v-for="t in genres"
      :key="`g${t}`"
      :href="tagLink('genre', t)"
      :aria-current="at.page === 'genre' && at.name === t ? 'page' : undefined"
      >{{ t }}</a
    >
    <a v-for="t in styles" :key="`s${t}`" :href="tagLink('style', t)">{{ t }}</a>
  </nav>
</template>
