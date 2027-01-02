<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import type { ReleaseDetail } from '../lib/api.ts';
import type { songs } from '../lib/credits.ts';
import { count } from '../lib/words.ts';
import NameLinks from './NameLinks.vue';
import { local } from '../state/address.ts';

/** pages: the lines that have a page of their own, because several acts recorded the song. */
const props = defineProps<{ songs: ReturnType<typeof songs>; pages: ReleaseDetail['songPages'] }>();
const pageOf = computed(() => new Map(props.pages.map((p) => [p.line, p])));
const columns = computed(() =>
  (
    [
      ['Sings', 'sings'],
      ['Writes', 'writes'],
    ] as const
  ).filter(([, list]) => props.songs.some((s) => s[list].length)),
);
const title = useTemplateRef('title');
defineExpose({
  go() {
    title.value?.focus({ preventScroll: true });
    title.value?.scrollIntoView();
  },
});
</script>

<template>
  <h2 id="songs" ref="title" tabindex="-1">Songs</h2>
  <table class="songs" aria-labelledby="songs">
    <thead v-if="columns.length">
      <tr>
        <th scope="col">Song</th>
        <th v-for="[name] in columns" :key="name" scope="col">{{ name }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(s, i) in songs" :key="i">
        <th v-if="s.heading" class="part" scope="rowgroup" :colspan="1 + columns.length">{{ s.title }}</th>
        <template v-else>
          <th scope="row">
            <small v-if="s.position">{{ s.position }}</small> {{ s.title || 'Untitled' }}
            <div v-if="s.by.length" class="small"><NameLinks :list="s.by" /></div>
            <a v-if="pageOf.get(i)" class="many" :href="local(`/song/${pageOf.get(i)!.id}`)"
              >{{ count(pageOf.get(i)!.acts, 'act') }}<span class="did"> recorded it</span
              ><span class="unseen">: {{ s.title }}</span></a
            >
          </th>
          <td v-for="[name, list] in columns" :key="name"><NameLinks :list="s[list]" /></td>
        </template>
      </tr>
    </tbody>
  </table>
  <p v-if="columns.length" class="small">An empty space means Discogs names nobody for that song.</p>
</template>

<style>
.songs {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  margin: 0 0 10px;
  font-size: 15px;
  line-height: 1.35;
}

.songs th,
.songs td {
  text-align: left;
  vertical-align: top;
  padding: 9px 10px 9px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: break-word;
}

.songs th {
  font-weight: 700;
}

.songs thead th {
  padding-top: 0;
  font-size: 14px;
  color: var(--soft);
}

.songs thead th:first-child:not(:last-child) {
  width: 42%;
}

/* Room for long names, which would break in the middle. */
@media (max-width: 599.9px) {
  .songs {
    font-size: 14px;
  }

  .songs :is(th, td) {
    padding-right: 6px;
  }

  .songs thead th:first-child:not(:last-child) {
    width: 34%;
  }

  /* No room, but a screen reader still says it. */
  .songs .did {
    position: absolute;
    clip-path: inset(50%);
  }
}

.songs small {
  color: var(--hott);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.songs .part {
  padding-top: 20px;
  font-weight: 800;
}

.songs a {
  font-weight: 400;
}

.songs .many {
  display: table; /* on a line of its own, as wide as its text */
  margin-top: 6px;
  padding: 5px 10px;
  border-radius: 4px;
  background: var(--fill);
  font-size: 14px;
  font-weight: 700;
}

.songs .many:hover {
  background: var(--hot);
  color: #1c1358;
}
</style>
