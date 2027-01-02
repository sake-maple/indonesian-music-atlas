<script setup lang="ts">
// One story, or the list of them.
import StoryInlay from '../components/StoryInlay.vue';
import { parts, stories, told } from '../lib/stories.ts';
import { link, local } from '../state/address.ts';
import { graph, story, words } from '../state/atlas.ts';

const known = (p: { type: string; id: number }) =>
  p.type === 'release' ? graph.value!.albumOf.has(p.id) : graph.value!.byKey.has(`a${p.id}`);
</script>

<template>
  <StoryInlay v-if="story" :key="story.slug" class="tale" :title="told(story, words.lang).title" :graph="graph!">
    <p v-for="(text, i) in told(story, words.lang).text" :key="i">
      <template v-for="(p, j) in parts(text)" :key="j"
        ><a v-if="p.id && known(p)" class="name" :href="link(p)">{{ p.text }}</a
        ><template v-else>{{ p.text }}</template></template
      >
    </p>
    <p v-if="story.song" class="row">
      <a class="go" :href="link({ type: 'song', id: story.song })">{{ words.song.everyone }}</a>
    </p>
  </StoryInlay>
  <h2 v-if="story">{{ words.tales.more }}</h2>
  <header v-else class="opening">
    <h2>{{ words.stories }}</h2>
    <p>{{ words.tales.intro }}</p>
  </header>
  <ul class="tales">
    <li v-for="s in stories.filter((s) => s !== story)" :key="s.slug">
      <a :href="local(`/story/${s.slug}`)"
        ><b>{{ told(s, words.lang).title }}</b
        ><span>{{ told(s, words.lang).summary }}</span></a
      >
    </li>
  </ul>
</template>

<style>
.tale {
  --front: 420px;
}

.tale .cover p {
  margin: 0;
  max-width: 68ch;
  font-size: 17px;
  line-height: 1.5;
}

.tales {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 14px;
  margin: 16px 0 0;
  padding: 0;
}

.tales a {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 20px 18px 22px;
  border-radius: 6px;
  background: var(--c);
  color: var(--t);
  text-decoration: none;
  transition:
    transform 0.22s var(--spring),
    box-shadow 0.22s var(--spring);
}

.tales b {
  font: 900 44px/0.92 var(--big);
}

.tales span {
  font-size: 17px;
}

@media (min-width: 860px) {
  .panel .tale .cover h2 {
    font-size: 72px;
  }
}

@media (hover: hover) {
  .tales a:hover {
    transform: translateY(-6px);
    box-shadow: 0 6px 0 var(--ink);
  }
}
</style>
