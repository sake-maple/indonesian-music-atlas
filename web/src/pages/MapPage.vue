<script setup lang="ts">
import { computed } from 'vue';
import type { Whole } from '../../../src/whole.ts';
import { BIG, square } from '../map/whole.ts';
import { pointed } from '../state/atlas.ts';

const props = defineProps<{ whole: Whole }>();
const at = computed(() => square(props.whole.acts));
const index = computed(() => props.whole.acts.slice(0, BIG).map((a) => ({ id: a[0], name: a[1], square: at.value(a) })).sort((a, b) => a.name.localeCompare(b.name)));
</script>

<template>
  <section class="index">
    <h2>{{ whole.acts.length.toLocaleString('en') }} acts</h2>
    <p>{{ whole.connected.toLocaleString('en') }} of them connect through the records and people they share. The outer grooves are everyone else. A bigger dot has more records. Zoom in for more names.</p>
    <h2>Index</h2>
    <p class="small">The {{ index.length }} acts with the most records, in orange on the map, and the square to look in.</p>
    <ul>
      <li v-for="a in index" :key="a.id">
        <a :href="`#/artist/${a.id}`" @pointerenter="(e) => { if (e.pointerType === 'mouse') pointed = a.id; }" @pointerleave="pointed = 0" @focus="pointed = a.id" @blur="pointed = 0"><span>{{ a.name }}</span><b>{{ a.square }}</b></a>
      </li>
    </ul>
  </section>
</template>

<style>
.index h2:first-child {
  font-size: 64px;
}

.index ul {
  list-style: none;
  margin: 0 0 20px;
  padding: 0;
  columns: 2;
  column-gap: 20px;
}

.index li {
  break-inside: avoid;
  border-top: 1px solid var(--line);
}

.index a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 36px;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  text-decoration: none;
}

.index a:hover {
  text-decoration: underline;
}

.index b {
  color: var(--hott);
}

@media (max-width: 859.9px) {
  .index a {
    min-height: 44px;
  }
}
</style>
