<script setup lang="ts">
// A decade, genre, style, label or studio.
import { computed } from 'vue';
import ActShelf from '../components/ActShelf.vue';
import DecadeTapes from '../components/DecadeTapes.vue';
import TagLinks from '../components/TagLinks.vue';
import type { Group } from '../lib/api.ts';
import { graph, opened as at, start, title, words } from '../state/atlas.ts';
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
      <h2>{{ title }}</h2>
      <p>
        <b>{{
          words.group.total(group.records, at.page === 'era' && !at.id ? 'undated' : studio ? 'studio' : '')
        }}</b>{{ ' ' }}
        <template v-if="shelved.length">
          {{ group.actCount > shelved.length ? words.group.most(shelved.length) : '' }}
          {{ wide && new Set(shelved.map((a) => a.records)).size > 1 ? words.group.thick : '' }}
          {{ linked.length ? words.group.arc : '' }}
          {{ linked.some((e) => !e.near) ? words.group.dotted : '' }}
        </template>
        {{ ' '
        }}<a
          v-if="(at.page === 'label' || studio) && at.id > 0"
          :href="`https://www.discogs.com/label/${at.id}`"
          target="_blank"
          rel="noopener"
          >{{ words.discogs }}</a
        >
      </p>
    </header>
    <TagLinks :aria-label="words.group.styles" :styles="group.styles" />
    <ActShelf v-if="shelved.length" :acts="shelved" :graph="graph!" />
    <p v-if="at.page === 'era' && at.id">
      {{ words.group.earliest }}
    </p>
    <p v-if="studio">{{ words.group.studio }}</p>
    <template v-if="at.page !== 'label' && !studio">
      <h2>{{ at.page === 'era' ? words.group.another : words.decades }}</h2>
      <DecadeTapes />
      <h2>{{ words.byGenre }}</h2>
      <TagLinks :aria-label="words.genres" :genres="start!.genres" />
    </template>
    <template v-if="more.length">
      <h2>{{ words.group.more }}</h2>
      <div class="list many">
        <a v-for="a in more" :key="a.id" :href="local(`/artist/${a.id}`)"
          ><div>{{ a.name }}</div>
          <span>{{ words.records(a.records) }}</span></a
        >
      </div>
      <p v-if="group.actCount > group.acts.length">
        {{ words.group.shelf(group.acts.length, words.number(group.actCount)) }}
      </p>
    </template>
    <template v-if="group.listed.length">
      <h2>{{ at.page === 'label' || studio ? words.group.records : words.group.compilations }}</h2>
      <div class="list many">
        <a v-for="r in group.listed" :key="r.id" :href="local(`/release/${r.id}`)"
          ><div>{{ r.title }}</div>
          <span>{{ r.year ?? '?' }}</span></a
        >
      </div>
      <p v-if="group.listedCount > group.listed.length">
        {{ words.group.first(group.listed.length, words.number(group.listedCount)) }}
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
