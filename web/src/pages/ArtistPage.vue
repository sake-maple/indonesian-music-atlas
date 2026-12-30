<script setup lang="ts">
import { computed } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import NameLinks from '../components/NameLinks.vue';
import type { ArtistDetail, Credit } from '../lib/api.ts';
import { listen, roles } from '../lib/credits.ts';
import { from, routeLink, to } from '../state/address.ts';
import { between, graph } from '../state/atlas.ts';

const props = defineProps<{ artist: ArtistDetail }>();

/** Versions of one album become one entry. */
const works = computed(() => {
  const grouped = new Map<number, { id: number; title: string; year: number | null; credits: Credit[] }>();
  for (const r of props.artist.releases) {
    const id = r.albumId, known = grouped.get(id);
    grouped.set(id, { id, title: graph.value?.byKey.get(`r${id}`)?.name ?? r.title, year: known?.year ?? r.year, credits: [...(known?.credits ?? []), ...r.credits] });
  }
  return [...grouped.values()];
});
const onMap = computed(() => works.value.filter((w) => graph.value?.byKey.has(`r${w.id}`)).length);
/** Nothing for people who are only credited, such as designers: nobody can listen to them. */
const listening = computed(() => (props.artist.releases.some((r) => r.credits.some((c) => c.kind !== 'credit')) ? listen(props.artist.name) : []));
/** Set when only a later edition of a record credits this artist. */
const editionOf = (album: number) => between(`a${props.artist.id}`, `r${album}`)?.link?.edition;
/** The year on the map, so a reissue credit doesn't make a record look new. */
const yearOf = (w: { id: number; year: number | null }) => graph.value?.byKey.get(`r${w.id}`)?.year ?? w.year;
</script>

<template>
  <section>
    <h2>{{ artist.name }}</h2>
    <p class="small">
      <template v-if="artist.otherProfiles.length">Also credited as {{ artist.otherProfiles.join(', ') }} · </template>
      <a :href="`https://www.discogs.com/artist/${artist.id}`" target="_blank" rel="noopener">Open on Discogs</a>
    </p>
    <nav v-if="listening.length" class="tags" aria-label="Listen">
      <a v-for="s in listening" :key="s.name" :href="s.url" target="_blank" rel="noopener">Search on {{ s.name }}</a>
    </nav>
    <p v-if="artist.alsoKnownAs.length">Also known as
      <NameLinks :list="artist.alsoKnownAs" />
    </p>
    <p v-for="d in artist.possibleDuplicates" :key="d.id" class="small">
      <span class="unsure-tag">Possible duplicate</span> of <a class="name" :href="`#/artist/${d.id}`">{{ d.name }}</a>: {{ d.reason }}. <a href="#/duplicates">How to fix it</a>
    </p>
    <p v-if="artist.members.length">Members, current and past:
      <NameLinks :list="artist.members" />
    </p>
    <p v-if="artist.memberOf.length">Current or past member of
      <NameLinks :list="artist.memberOf" />
    </p>
    <div class="row">
      <a class="go" :href="routeLink(artist.id, to === artist.id ? from : to)">Start route here</a>
      <a class="go alt" :href="routeLink(from === artist.id ? to : from, artist.id)">End route here</a>
    </div>
    <p v-if="onMap < works.length" class="small">The map shows {{ onMap }} of {{ works.length }} records. All of them are listed here.</p>
    <ul class="rows rail">
      <li v-for="w in works" :key="w.id">
        <a :href="`#/release/${w.id}`">{{ w.title }}</a>{{ yearOf(w) ? `, ${yearOf(w)}` : '' }}
        <CreditMarks :unverified="w.credits.every((c) => !c.verified)" :edition="editionOf(w.id)" />
        <span class="small">{{ roles(w.credits) }}</span>
      </li>
    </ul>
  </section>
</template>
