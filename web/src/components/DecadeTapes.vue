<script setup lang="ts">
import { computed } from 'vue';
import { count } from '../lib/words.ts';
import { at } from '../state/address.ts';
import { start } from '../state/atlas.ts';

/** The fuller the left reel, the more records. The size of its tape, not its width, follows the count. */
const tapes = computed(() => {
  const decades = start.value?.decades ?? [],
    most = Math.max(...decades.map((d) => d.records));
  return decades.map(({ decade, records }) => ({
    decade,
    records,
    name: decade ? `${decade}s` : 'No year',
    full: records / most,
  }));
});
</script>

<template>
  <nav class="shelf" aria-label="Records by decade">
    <a
      v-for="t in tapes"
      :key="t.name"
      :href="`#/era/${t.decade ?? 'unknown'}`"
      :aria-current="at.page === 'era' && (at.id || null) === t.decade ? 'page' : undefined"
      :aria-label="`${t.decade ? t.name : 'Year unknown'}, ${count(t.records, 'record')}`"
      :style="{ '--full': Math.sqrt(t.full), '--rest': Math.sqrt(1 - t.full) }"
    >
      <span
        ><b>{{ t.name }}</b
        >{{ t.records.toLocaleString('en') }}</span
      >
      <i></i><i></i>
    </a>
  </nav>
</template>

<style>
.shelf {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px 8px;
}

.shelf a {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-content: space-between;
  justify-items: center;
  aspect-ratio: 1.4;
  padding: 7% 7% 11%;
  border-radius: 6px;
  background: var(--c);
  color: var(--t);
  text-decoration: none;
  transition: transform 0.22s var(--spring);
}

.shelf span {
  grid-column: 1/3;
  justify-self: stretch;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 3px;
  padding: 3px 5px;
  border-radius: 3px;
  background: #fff;
  color: #1c1358;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}

.shelf b {
  font: 900 20px/1.15 var(--big);
  white-space: nowrap;
}

/* A turning hub, with the wound tape around it. */
.shelf i {
  width: 14px;
  height: 14px;
  margin: 12px;
  border-radius: 50%;
  background: repeating-conic-gradient(#fff 0 30deg, #1c1358 0 60deg);
  box-shadow:
    0 0 0 calc(2px + 10px * var(--full)) #0d0830,
    0 0 0 calc(3px + 10px * var(--full)) #ffffff59;
}

.shelf i + i {
  box-shadow:
    0 0 0 calc(2px + 10px * var(--rest)) #0d0830,
    0 0 0 calc(3px + 10px * var(--rest)) #ffffff59;
}

.shelf a:focus-visible i {
  animation: wind 1.2s linear infinite;
}

@media (hover: hover) {
  .shelf a:hover {
    transform: translateY(-8px) rotate(-1.5deg);
  }

  .shelf a:hover i {
    animation: wind 1.2s linear infinite;
  }
}

.shelf [aria-current] {
  outline: 4px solid var(--ink);
  outline-offset: 3px;
}

@media (max-width: 699.9px) {
  .shelf {
    grid-template-columns: repeat(3, 1fr);
  }
}

/* A longer count has no room next to its decade. */
@media (max-width: 359.9px) {
  .shelf {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1240px) {
  .shelf {
    grid-template-columns: repeat(12, 1fr);
  }
}
</style>
