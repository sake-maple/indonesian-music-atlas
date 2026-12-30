<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import type { songs } from '../lib/credits.ts';
import NameLinks from './NameLinks.vue';

const props = defineProps<{ songs: ReturnType<typeof songs> }>();
const columns = computed(() => ([['Sings', 'sings'], ['Writes', 'writes']] as const).filter(([, list]) => props.songs.some((s) => s[list].length)));
const title = useTemplateRef('title');
defineExpose({ go() { title.value?.focus({ preventScroll: true }); title.value?.scrollIntoView(); } });
</script>

<template>
  <h2 id="songs" ref="title" tabindex="-1">Songs</h2>
  <table class="songs" aria-labelledby="songs">
    <thead v-if="columns.length"><tr><th scope="col">Song</th><th v-for="[name] in columns" :key="name" scope="col">{{ name }}</th></tr></thead>
    <tbody>
      <tr v-for="(s, i) in songs" :key="i">
        <th v-if="s.heading" class="part" scope="rowgroup" :colspan="1 + columns.length">{{ s.title }}</th>
        <template v-else>
          <th scope="row"><small v-if="s.position">{{ s.position }}</small> {{ s.title || 'Untitled' }}<div v-if="s.by.length" class="small"><NameLinks :list="s.by" /></div></th>
          <td v-for="[name, list] in columns" :key="name"><NameLinks :list="s[list]" /></td>
        </template>
      </tr>
    </tbody>
  </table>
  <p v-if="columns.length" class="small">An empty space means Discogs names nobody for that song.</p>
</template>
