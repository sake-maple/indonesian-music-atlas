<script setup lang="ts">
import { computed } from 'vue';
import { count } from '../lib/words.ts';
import { at } from '../state/address.ts';
import { start } from '../state/atlas.ts';

const decades = computed(() => start.value?.decades ?? []);
const most = computed(() => Math.max(...decades.value.map((d) => d.records)));
</script>

<template>
  <nav class="eras" aria-label="Records by decade">
    <a v-for="d in decades" :key="d.decade ?? 0" :href="`#/era/${d.decade ?? 'unknown'}`" :aria-current="at.page === 'era' && (at.id || null) === d.decade ? 'page' : undefined" :aria-label="`${d.decade ? `${d.decade}s` : 'Year unknown'}, ${count(d.records, 'record')}`" :title="d.decade ? `${d.decade}s` : 'Year unknown'">
      <span>{{ d.records }}</span><i :style="{ height: `${Math.max(3, (d.records / most) * 72)}px` }"></i>{{ d.decade ? `’${String(d.decade).slice(2)}s` : '?' }}
    </a>
  </nav>
</template>
