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

<style>
.eras{display:flex;align-items:flex-end;gap:4px;margin:16px 0}
.eras a{flex:1;min-height:44px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;font-size:12px;font-weight:700;color:var(--soft);text-decoration:none}
.eras i{width:100%;border-radius:4px 4px 0 0;background:var(--tape);transform-origin:bottom;transition:transform .16s,background .16s}
.eras a:hover i{transform:scaleY(1.12)}
.eras :is(a:hover,[aria-current]) i{background:var(--hot)}
.eras [aria-current]{color:var(--ink)}
</style>
