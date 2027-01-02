<script setup lang="ts">
import { computed } from 'vue';
import DayStrip from '../components/DayStrip.vue';
import DecadeTapes from '../components/DecadeTapes.vue';
import NewStrip from '../components/NewStrip.vue';
import SongList from '../components/SongList.vue';
import StoryInlay from '../components/StoryInlay.vue';
import TagLinks from '../components/TagLinks.vue';
import { connectLink, local } from '../state/address.ts';
import { told } from '../lib/stories.ts';
import { opener, openerGraph, start, words } from '../state/atlas.ts';

const tale = computed(() => told(opener, words.value.lang));
</script>

<template>
  <StoryInlay :title="tale.title" :graph="openerGraph!">
    <p>{{ tale.summary }}</p>
    <div class="row">
      <a class="go" :href="local(`/story/${opener.slug}`)">{{ words.readStory }}</a>
      <a class="go alt" :href="connectLink">{{ words.connectTwo }}</a>
    </div>
    <p class="what">{{ words.what }}</p>
  </StoryInlay>
  <NewStrip v-if="start!.news" :news="start!.news" />
  <DayStrip />
  <h2>{{ words.decades }}</h2>
  <p>{{ words.decadesHow }}</p>
  <DecadeTapes />
  <template v-if="start!.songs.length">
    <h2>{{ words.songs }}</h2>
    <p>{{ words.songsHow }}</p>
    <SongList :songs="start!.songs" />
  </template>
  <div class="ways">
    <section>
      <h2>{{ words.byGenre }}</h2>
      <TagLinks :aria-label="words.genres" :genres="start!.genres" />
    </section>
    <section>
      <h2>{{ words.starts }}</h2>
      <p>{{ words.startsHow }}</p>
      <div class="list">
        <a v-for="s in start!.starts" :key="s.id" :href="local(`/artist/${s.id}`)"
          ><div>{{ s.name }}</div>
          <span>{{ words.decade(s.decade) }}</span></a
        >
      </div>
    </section>
  </div>
</template>

<style>
.full h2 {
  margin: 28px 0 8px;
  font-size: 38px;
}

.full h2 + p {
  margin: 0 0 14px;
}

.ways .list > a {
  border-color: var(--ink);
}

.ways .list > a span {
  color: inherit;
}

@media (max-width: 859.9px) {
  /* Above the story, to say what the site is. */
  .cover .what {
    order: -1;
    padding-bottom: 12px;
    border-bottom: 2px solid #ffffff55;
    font-size: 16px;
  }
}

@media (min-width: 860px) {
  .cover .what {
    margin-top: auto;
    padding-top: 14px;
    border-top: 2px solid #ffffff55;
    font-size: 16px;
  }

  .ways {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 32px;
  }

  .ways .list {
    columns: 2;
    column-gap: 24px;
  }

  .ways .list > a {
    break-inside: avoid;
  }
}

@media (min-width: 1180px) {
  .ways .list {
    columns: 3;
  }
}
</style>
