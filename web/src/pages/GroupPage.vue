<script setup lang="ts">
// A decade, genre, style or label.
import DecadeBars from '../components/DecadeBars.vue';
import TagLinks from '../components/TagLinks.vue';
import type { Group } from '../lib/api.ts';
import { count } from '../lib/words.ts';
import { at } from '../state/address.ts';
import { graph, start } from '../state/atlas.ts';

defineProps<{ group: Group }>();
</script>

<template>
  <DecadeBars />
  <TagLinks aria-label="Genres" :genres="start!.genres" />
  <div class="list">
    <h2>{{ group.name }}</h2>
    <p class="small">
      {{ count(group.records, 'record') }} in the atlas{{ at.page !== 'era' ? '.' : at.id ? ', by the earliest year Discogs has for each. Some may be reissues of older music.' : ' without a year on Discogs.' }}
      <a v-if="at.page === 'label' && at.id > 0" class="inline" :href="`https://www.discogs.com/label/${at.id}`" target="_blank" rel="noopener">Open on Discogs</a>
    </p>
    <TagLinks aria-label="Styles" :styles="group.styles" />
    <p v-if="graph!.nodes.length < group.acts.length" class="small">The map shows the {{ graph!.nodes.length }} acts with the most records.</p>
    <a v-for="a in group.acts" :key="a.id" :href="`#/artist/${a.id}`"><div>{{ a.name }}</div><span>{{ count(a.records, 'record') }}</span></a>
    <p v-if="group.actCount > group.acts.length" class="small">The {{ group.acts.length }} acts with the most records, of {{ group.actCount }}.</p>
    <h2 v-if="at.page === 'label'">Records</h2>
    <a v-for="r in group.listed" :key="r.id" :href="`#/release/${r.id}`"><div>{{ r.title }}</div><span>{{ at.page === 'label' ? r.year ?? '?' : 'Compilation' }}</span></a>
    <p v-if="group.listedCount > group.listed.length" class="small">The first {{ group.listed.length }} of {{ group.listedCount }}.</p>
  </div>
</template>
