<script setup lang="ts">
import { start } from '../state/atlas.ts';
import DecadeBars from './DecadeBars.vue';
import TagLinks from './TagLinks.vue';
</script>

<template>
  <h2>Browse by decade</h2>
  <DecadeBars />
  <h2>Browse by genre</h2>
  <TagLinks aria-label="Genres" :genres="start!.genres" />
  <div class="list">
    <h2>Start with an act</h2>
    <p class="small">For each decade, the acts on the most compilations.</p>
    <a v-for="s in start!.starts" :key="s.id" :href="`#/artist/${s.id}`"><div>{{ s.name }}</div><span>{{ s.decade }}s</span></a>
  </div>
</template>
