<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import CreditMarks from '../components/CreditMarks.vue';
import SongTable from '../components/SongTable.vue';
import TagLinks from '../components/TagLinks.vue';
import type { Credit, ReleaseDetail } from '../lib/api.ts';
import { listen, roles, songs } from '../lib/credits.ts';
import { link } from '../state/address.ts';
import { graph, key } from '../state/atlas.ts';
import { wide } from '../state/screen.ts';

const props = defineProps<{ release: ReleaseDetail }>();
const table = useTemplateRef('table');

const people = computed(() => {
  const grouped = new Map<string, Credit[]>();
  for (const c of props.release.credits) {
    if (c.kind === 'main' && !c.artistId) continue; // "Various"
    const key = String(c.artistId ?? c.name);
    grouped.set(key, [...(grouped.get(key) ?? []), c]);
  }
  return [...grouped.values()];
});
const songList = computed(() => songs(props.release));
const songCount = computed(() => songList.value.filter((s) => !s.heading).length);
const links = computed(() => graph.value?.byKey.get(key({ type: 'release', id: props.release.id }))?.links ?? []);
const lateCredits = computed(() => links.value.some((e) => e.link?.edition));
/** On the map because of another version of this record. */
const elsewhere = computed(() => {
  const here = new Set(props.release.credits.map((c) => c.artistId));
  return links.value.filter((e) => e.link && !here.has(e.artist.id));
});
const listening = computed(() => listen(props.release.credits.find((c) => c.kind === 'main' && c.artistId)?.name ?? '', props.release.title));
</script>

<template>
  <section>
    <i class="sleeve" aria-hidden="true">{{ release.year ?? '?' }}</i>
    <h2>{{ release.title }}</h2>
    <p class="small">
      {{ [release.year, release.country, release.formats.join(' + ')].filter(Boolean).join(' · ') }} ·
      <a :href="`https://www.discogs.com/release/${release.id}`" target="_blank" rel="noopener">Open on Discogs</a>
    </p>
    <nav class="tags" aria-label="Listen">
      <a v-for="s in listening" :key="s.name" :href="s.url" target="_blank" rel="noopener">Search on {{ s.name }}</a>
      <button v-if="songCount" @click="table?.go()">See {{ songCount === 1 ? 'the song' : `${songCount} songs` }}</button>
    </nav>
    <p class="small">
      <template v-for="(l, i) in release.labels" :key="i">{{ i ? ', ' : 'Label: ' }}<a v-if="l.id" :href="`#/label/${l.id}`">{{ l.name }}</a><template v-else>{{ l.name }}</template>{{ l.catalogNumber === 'none' ? '' : ` ${l.catalogNumber}` }}</template>
    </p>
    <TagLinks aria-label="Genres and styles" :genres="release.genres" :styles="release.styles" />
    <p v-if="lateCredits && wide" class="small">A year on a line means the person is only credited from that edition on.</p>
    <ul class="rows rail">
      <li v-for="c in people" :key="c[0]!.artistId ?? c[0]!.name">
        <a v-if="c[0]!.artistId" :href="`#/artist/${c[0]!.artistId}`">{{ c[0]!.name }}</a><b v-else>{{ c[0]!.name }}</b>
        <CreditMarks :unverified="c.every((x) => !x.verified)" />
        <span class="small">{{ roles(c) }}</span>
      </li>
      <li v-if="!people.length">Discogs lists no credits for this version.</li>
    </ul>
    <template v-if="elsewhere.length">
      <h2>Only credited on other versions</h2>
      <ul class="rows rail">
        <li v-for="e in elsewhere" :key="e.key">
          <a :href="link(e.artist)">{{ e.artist.name }}</a>
          <CreditMarks :unverified="!e.link!.verified" :edition="e.link!.edition" />
          <span class="small">{{ [e.link!.main ? 'Main artist' : '', ...e.link!.roles].filter(Boolean).join(', ') || (e.link!.track ? 'Track artist' : 'Role unknown') }}</span>
        </li>
      </ul>
    </template>
    <SongTable v-if="songList.length" ref="table" :songs="songList" />
    <details v-if="release.versions.length" class="small versions" :open="release.versions.length < 8">
      <summary>{{ release.versions.length }} other {{ release.versions.length === 1 ? 'version' : 'versions' }}</summary>
      <ul><li v-for="v in release.versions" :key="v.id"><a :href="`#/release/${v.id}`">{{ [v.country, v.year].filter(Boolean).join(', ') || 'Unknown country' }}</a> {{ v.formats.join(' + ') }}</li></ul>
    </details>
  </section>
</template>
