<script setup lang="ts">
import DayStrip from '../components/DayStrip.vue';
import DecadeTapes from '../components/DecadeTapes.vue';
import NewStrip from '../components/NewStrip.vue';
import SongList from '../components/SongList.vue';
import StoryInlay from '../components/StoryInlay.vue';
import TagLinks from '../components/TagLinks.vue';
import { connectLink } from '../state/address.ts';
import { opener, openerGraph, start } from '../state/atlas.ts';
</script>

<template>
  <StoryInlay :title="opener.title" :graph="openerGraph!">
    <p>{{ opener.summary }}</p>
    <div class="row">
      <a class="go" :href="`/story/${opener.slug}`">Read the story</a>
      <a class="go alt" :href="connectLink">Connect two acts</a>
    </div>
    <p class="what">See who played on whose record, who was in which band, and how one act leads to another.</p>
  </StoryInlay>
  <NewStrip v-if="start!.news" :news="start!.news" />
  <DayStrip />
  <h2>Pull out a decade</h2>
  <p>The fuller the left reel, the more records.</p>
  <DecadeTapes />
  <template v-if="start!.songs.length">
    <h2>The most recorded songs</h2>
    <p>The longer the tape, the more acts recorded it.</p>
    <SongList :songs="start!.songs" />
  </template>
  <div class="ways">
    <section>
      <h2>Browse by genre</h2>
      <TagLinks aria-label="Genres" :genres="start!.genres" />
    </section>
    <section>
      <h2>Start with an act</h2>
      <p>For each decade, the acts on the most compilations.</p>
      <div class="list">
        <a v-for="s in start!.starts" :key="s.id" :href="`/artist/${s.id}`"
          ><div>{{ s.name }}</div>
          <span>{{ s.decade }}s</span></a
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
