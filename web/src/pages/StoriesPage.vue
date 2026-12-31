<script setup lang="ts">
// One story, or the list of them.
import TroubleNote from '../components/TroubleNote.vue';
import { parts, stories } from '../lib/stories.ts';
import { link } from '../state/address.ts';
import { graph, problem, story } from '../state/atlas.ts';

const onMap = (p: { type: string; id: number }) => !!graph.value && (p.type === 'release' ? graph.value.albumOf.has(p.id) : graph.value.byKey.has(`a${p.id}`));
</script>

<template>
  <article class="story">
    <TroubleNote v-if="problem" :text="problem" />
    <template v-else-if="story">
      <h2>{{ story.title }}</h2>
      <p v-for="(text, i) in story.text" :key="i"><template v-for="(p, j) in parts(text)" :key="j"><a v-if="p.id && onMap(p)" class="name" :href="link(p)">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></p>
      <p v-if="graph!.edges.some((e) => e.link?.edition)" class="small">A year on a line means the person is only credited from that edition on.</p>
      <h2>More stories</h2>
    </template>
    <ul class="rows">
      <li v-for="s in stories.filter((s) => s !== story)" :key="s.slug"><a :href="`#/story/${s.slug}`">{{ s.title }}</a><span class="small">{{ s.summary }}</span></li>
    </ul>
  </article>
</template>
