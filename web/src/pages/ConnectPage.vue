<script setup lang="ts">
import { computed, ref } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import HitList from '../components/HitList.vue';
import type { Hit } from '../lib/api.ts';
import { phrase } from '../lib/credits.ts';
import { from, link, open, routeLink, skip, to } from '../state/address.ts';
import { names, problem, searching, sentences, steps } from '../state/atlas.ts';
import { useSearch } from '../state/search.ts';

const { q, found, failed, search, clear } = useSearch(true);
const picking = ref<'from' | 'to' | ''>(''); // the box being typed in
const boxes = computed(() => ([['from', 'From', from.value], ['to', 'To', to.value]] as const).map(([side, label, id]) => ({ side, label, name: names.get(id) ?? '' })));
const pickLink = (h: Hit) => (picking.value === 'from' ? routeLink(h.id, to.value) : routeLink(from.value, h.id));
const picked = (h: Hit) => { names.set(h.id, h.name); picking.value = ''; clear(); };
</script>

<template>
  <div class="pick">
    <label v-for="b in boxes" :key="b.side">{{ b.label }}
      <input type="search" autocomplete="off" maxlength="100" :value="picking === b.side ? q : b.name" :placeholder="b.name || 'Type a name'"
        @focus="q = ''; picking = b.side" @blur="q || (picking = '')" @input="picking = b.side; q = ($event.target as HTMLInputElement).value">
    </label>
    <button class="swap" aria-label="Swap the two names" @click="open(routeLink(to, from))">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h15M14 3l4 4-4 4M19 15H4M8 11l-4 4 4 4" /></svg>
    </button>
  </div>
  <HitList v-if="found && picking" :hits="found" :failed="failed" :to="pickLink" none="Nobody by that name in the atlas." @pick="picked" @retry="search()" />
  <label class="check"><input type="checkbox" :checked="skip" @change="open(routeLink(from, to, !skip))">Skip compilations, so routes run through people</label>
  <div aria-live="polite">
    <p v-if="searching">Searching for the shortest route…</p>
    <p v-else-if="problem">{{ problem }}</p>
    <p v-else-if="!from || !to || from === to">Pick two different names to see how they connect.</p>
    <template v-else-if="steps && !steps.length">
      <h2>No route yet</h2>
      <p>{{ skip ? 'Without compilations, these two never meet. Untick “Skip compilations” to look again.' : 'Nothing in the atlas links these two.' }}</p>
    </template>
    <template v-else-if="steps">
      <h2>{{ steps[0]!.name }} to {{ steps.at(-1)!.name }} in {{ sentences.length }} steps</h2>
      <ol class="steps">
        <li v-for="e in sentences" :key="e.key">
          <a :href="link(e.artist)">{{ e.artist.name }}</a> {{ phrase(e.link) }} <a :href="link(e.to)">{{ e.to.name }}</a>
          <CreditMarks :unverified="e.link?.verified === false" :edition="e.link?.edition" />
        </li>
      </ol>
    </template>
  </div>
</template>
