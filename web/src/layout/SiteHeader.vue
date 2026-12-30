<script setup lang="ts">
import { useTemplateRef } from 'vue';
import type { Hit } from '../lib/api.ts';
import HitList from '../components/HitList.vue';
import { at, connecting, connectLink, link, tagLink, telling } from '../state/address.ts';
import { useSearch } from '../state/search.ts';

const { q, found, failed, search, clear } = useSearch();
const finder = useTemplateRef('finder');
/** The results lie over the page, so going on with the page closes them. */
const leave = (ev: Event) => { if (found.value && !finder.value?.contains(ev.target as Element)) clear(); };
addEventListener('pointerdown', leave);
addEventListener('focusin', leave);
const hitLink = (h: Hit) => (h.type === 'genre' || h.type === 'style' ? tagLink(h.type, h.name) : link(h));
</script>

<template>
  <header>
    <div class="brand">
      <h1>Indonesian Music Atlas</h1>
      <a class="by" href="#/about">Made by 「ＲＩＣＫ」</a>
    </div>
    <nav class="nav" aria-label="Main">
      <a href="#/explore" :aria-current="connecting || telling || ['map', 'about'].includes(at.page) ? undefined : 'page'"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="8" /><circle cx="11" cy="11" r="2.5" /></svg>Explore</a>
      <a :href="connectLink" :aria-current="connecting ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="4" cy="17" r="2.6" /><circle cx="18" cy="5" r="2.6" /><path d="M6 15 16 7" /></svg>Connect</a>
      <a href="#/stories" :aria-current="telling ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 5h16M3 11h16M3 17h10" /></svg>Stories</a>
      <a href="#/map" :aria-current="at.page === 'map' ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="1.6" /><circle cx="4" cy="6" r="1.6" /><circle cx="17" cy="5" r="1.6" /><circle cx="6" cy="17" r="1.6" /><circle cx="18" cy="15" r="1.6" /></svg>Whole map</a>
    </nav>
    <div ref="finder" class="find" role="search">
      <svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="9.5" cy="9.5" r="6.5" /><path d="m14.5 14.5 5 5" /></svg>
      <input v-model="q" type="search" autocomplete="off" maxlength="100" aria-label="Find a band, record, person, label or style" placeholder="Find a band, record or person" @keydown.esc="clear()">
      <HitList v-if="found" class="hits" :hits="found" :failed="failed" :to="hitLink" none="Nothing by that name in the atlas." @pick="clear()" @retry="search()" />
    </div>
  </header>
</template>
