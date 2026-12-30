<script setup lang="ts">
import { computed } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import SearchBox from '../components/SearchBox.vue';
import type { Hit } from '../lib/api.ts';
import { phrase } from '../lib/credits.ts';
import { from, link, open, routeLink, skip, to } from '../state/address.ts';
import { names, problem, searching, sentences, steps } from '../state/atlas.ts';

const boxes = computed(() => ([['from', 'From', from.value], ['to', 'To', to.value]] as const).map(([side, label, id]) => ({ side, label, name: names.get(id) ?? '' })));
const pickLink = (side: 'from' | 'to', h: Hit) => (side === 'from' ? routeLink(h.id, to.value) : routeLink(from.value, h.id));
</script>

<template>
  <div class="pick">
    <div v-for="b in boxes" :key="b.side">
      <label :for="`box-${b.side}`">{{ b.label }}</label>
      <SearchBox :id="`box-${b.side}`" :name="b.name" :placeholder="b.name || 'Type a name'" artists-only :to="(h) => pickLink(b.side, h)" none="Nobody by that name in the atlas." @pick="(h) => names.set(h.id, h.name)" />
    </div>
    <button class="swap" aria-label="Swap the two names" @click="open(routeLink(to, from))">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h15M14 3l4 4-4 4M19 15H4M8 11l-4 4 4 4" /></svg>
    </button>
  </div>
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

<style>
.pick{display:grid;grid-template-columns:minmax(0,1fr) 48px;gap:8px}
.pick>div{grid-column:1}
.pick label{display:block;font-size:14px;color:var(--soft)}
.swap{grid-area:1/2/3/3;align-self:center;height:48px;border:0;border-radius:5px;background:var(--fill);display:grid;place-items:center}
.swap svg{transform:rotate(90deg);transition:transform .3s}
.swap:hover svg{transform:rotate(270deg)}
.check{display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px}
.check input{width:20px;height:20px;accent-color:var(--hott)}
.steps{list-style:none;margin:0;padding:0}
.steps li{position:relative;padding:0 0 14px 30px}
.steps li::before{content:"";position:absolute;z-index:1;left:0;top:3px;width:18px;height:18px;border-radius:50%;background:var(--hot);border:3px solid var(--tape)}
.steps li::after{content:"";position:absolute;left:6px;top:14px;bottom:-10px;width:6px;background:var(--tape)}
.steps li:last-child::after{display:none}
.steps a{font-weight:700}
</style>
