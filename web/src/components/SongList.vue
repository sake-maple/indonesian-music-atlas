<script setup lang="ts">
import { computed } from 'vue';
import type { SongCard } from '../lib/api.ts';
import { writers } from '../lib/credits.ts';
import { local } from '../state/address.ts';
import { words } from '../state/atlas.ts';

/** by: also say who wrote each song. */
const props = withDefaults(defineProps<{ songs: SongCard[]; by?: boolean }>(), { by: true });
const most = computed(() => Math.max(...props.songs.map((s) => s.acts)));
</script>

<template>
  <ul class="sung">
    <li v-for="s in songs" :key="s.id">
      <a :href="local(`/song/${s.id}`)" :style="{ '--part': s.acts / most }">
        <span
          ><b>{{ s.title }}</b
          ><small v-if="by">{{ writers(s, words) }}</small></span
        >
        <span class="many"
          ><b>{{ s.acts }}</b
          ><small>{{ words.actsWord }}</small></span
        >
      </a>
    </li>
  </ul>
</template>

<style>
.sung {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
}

.sung a {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 8px 14px 12px;
  border-radius: 5px;
  overflow: hidden;
  background: var(--card);
  text-decoration: none;
}

.leaf .sung a {
  background: var(--fill);
}

/* The strip of tape. */
.sung a::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: calc(var(--part) * 100%);
  height: 6px;
  background: var(--hot);
  transition: height 0.22s var(--spring);
}

.sung a:is(:hover, :focus-visible)::after {
  height: 10px;
}

.sung a > span:first-child {
  overflow-wrap: break-word;
}

.sung b {
  display: block;
  font: 900 25px/1 var(--big);
}

.sung small {
  font-size: 14px;
  color: var(--soft);
}

.sung .many {
  flex: none;
  text-align: right;
}

.sung .many b {
  font-size: 32px;
}

.sung .many small {
  display: block;
  line-height: 1;
}

@media (min-width: 860px) {
  .sung {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
}
</style>
