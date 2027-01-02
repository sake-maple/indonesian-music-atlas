<script setup lang="ts">
// A decade, genre, style, label or studio.
import { computed } from 'vue';
import ActShelf from '../components/ActShelf.vue';
import DecadeTapes from '../components/DecadeTapes.vue';
import TagLinks from '../components/TagLinks.vue';
import type { Group } from '../lib/api.ts';
import { count } from '../lib/words.ts';
import { graph, opened as at, start } from '../state/atlas.ts';
import { huge, wide } from '../state/screen.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ group: Group }>();
const studio = computed(() => at.value.page === 'studio');
const shelved = computed(() => props.group.acts.slice(0, huge.value ? 40 : 30));
const more = computed(() => props.group.acts.slice(shelved.value.length));
const linked = computed(() => {
  const on = new Set(shelved.value.map((a) => a.id));
  return graph.value!.edges.filter((e) => !e.link && on.has(e.artist.id) && on.has(e.to.id));
});
</script>

<template>
  <article :key="`${at.page}${group.name}`">
    <header class="opening">
      <h2>{{ group.name }}</h2>
      <p>
        <b
          >{{ count(group.records, 'record') }} in the atlas{{
            at.page === 'era' && !at.id
              ? ' without a year on Discogs'
              : studio
                ? group.records === 1
                  ? ' was recorded here'
                  : ' were recorded here'
                : ''
          }}.</b
        >{{ ' ' }}
        <template v-if="shelved.length">
          {{ group.actCount > shelved.length ? `These are the ${shelved.length} acts with the most.` : '' }}
          {{ wide && new Set(shelved.map((a) => a.records)).size > 1 ? 'A thicker cassette has more of them.' : '' }}
          {{ linked.length ? 'An arc joins two acts that share a record or a person, in any year.' : '' }}
          {{ linked.some((e) => !e.near) ? 'A dotted arc joins a band and its member.' : '' }}
        </template>
        {{ ' '
        }}<a
          v-if="(at.page === 'label' || studio) && at.id > 0"
          :href="`https://www.discogs.com/label/${at.id}`"
          target="_blank"
          rel="noopener"
          >Open on Discogs</a
        >
      </p>
    </header>
    <TagLinks aria-label="Styles" :styles="group.styles" />
    <ActShelf v-if="shelved.length" :acts="shelved" :graph="graph!" />
    <p v-if="at.page === 'era' && at.id">
      By the earliest year Discogs has for each record. Some may be reissues of older music.
    </p>
    <p v-if="studio">Most records on Discogs don't say where they were recorded, so there may be more.</p>
    <template v-if="at.page !== 'label' && !studio">
      <h2>{{ at.page === 'era' ? 'Pull out another' : 'Pull out a decade' }}</h2>
      <DecadeTapes />
      <h2>Browse by genre</h2>
      <TagLinks aria-label="Genres" :genres="start!.genres" />
    </template>
    <template v-if="more.length">
      <h2>More acts</h2>
      <div class="list many">
        <a v-for="a in more" :key="a.id" :href="local(`/artist/${a.id}`)"
          ><div>{{ a.name }}</div>
          <span>{{ count(a.records, 'record') }}</span></a
        >
      </div>
      <p v-if="group.actCount > group.acts.length">
        With the shelf, these are the {{ group.acts.length }} acts with the most records, of
        {{ group.actCount.toLocaleString('en') }}.
      </p>
    </template>
    <template v-if="group.listed.length">
      <h2>{{ at.page === 'label' || studio ? 'Records' : 'Compilations' }}</h2>
      <div class="list many">
        <a v-for="r in group.listed" :key="r.id" :href="local(`/release/${r.id}`)"
          ><div>{{ r.title }}</div>
          <span>{{ r.year ?? '?' }}</span></a
        >
      </div>
      <p v-if="group.listedCount > group.listed.length">
        The first {{ group.listed.length }} of {{ group.listedCount.toLocaleString('en') }}.
      </p>
    </template>
  </article>
</template>

<style>
.panel .many > a {
  break-inside: avoid;
  border-color: var(--ink);
}

.panel .many > a span {
  color: inherit;
}

@media (min-width: 860px) {
  .many {
    columns: 260px;
    column-gap: 32px;
  }
}
</style>
