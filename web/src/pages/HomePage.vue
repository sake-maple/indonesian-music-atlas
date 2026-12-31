<script setup lang="ts">
import DecadeTapes from '../components/DecadeTapes.vue';
import StoryChart from '../components/StoryChart.vue';
import TagLinks from '../components/TagLinks.vue';
import { connectLink } from '../state/address.ts';
import { opener, openerGraph, start } from '../state/atlas.ts';
</script>

<template>
  <div class="inlay">
    <section class="cover">
      <h2>{{ opener.title }}</h2>
      <p>{{ opener.summary }}</p>
      <div class="row">
        <a class="go" :href="`#/story/${opener.slug}`">Read the story</a>
        <a class="go alt" :href="connectLink">Connect two acts</a>
      </div>
      <p class="what">See who played on whose record, who was in which band, and how one act leads to another.</p>
    </section>
    <div class="sheet"><StoryChart :graph="openerGraph!" /></div>
  </div>
  <h2>Pull out a decade</h2>
  <p>The fuller the left reel, the more records.</p>
  <DecadeTapes />
  <div class="ways">
    <section>
      <h2>Browse by genre</h2>
      <TagLinks aria-label="Genres" :genres="start!.genres" />
    </section>
    <section>
      <h2>Start with an act</h2>
      <p>For each decade, the acts on the most compilations.</p>
      <div class="list">
        <a v-for="s in start!.starts" :key="s.id" :href="`#/artist/${s.id}`"><div>{{ s.name }}</div><span>{{ s.decade }}s</span></a>
      </div>
    </section>
  </div>
</template>

<style>
.inlay {
  display: grid;
  background: var(--card);
  border-radius: 0 0 6px 6px;
}

.cover {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 16px;
  background: var(--night);
  color: #fff;
}

.panel .cover h2 {
  margin: 0;
  font-size: 52px;
  line-height: 0.92;
}

.cover p {
  margin: 0;
  font-size: 17px;
}

.cover .row {
  margin: 0;
}

.cover .go.alt {
  background: #fff;
  color: #1c1358;
}

.cover :focus-visible {
  outline-color: #fff;
}

/* The space is around the chart, not its margin: Firefox would take that off its width twice. */
.sheet {
  padding: 0 10px 10px 14px;
}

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
  .inlay {
    border-radius: 6px 0 6px 6px;
  }

  .cover {
    padding: 26px 28px 28px;
    border-radius: 6px 0 0;
  }

  .panel .cover h2 {
    font-size: 88px;
  }

  .cover p {
    font-size: 19px;
    line-height: 1.4;
  }

  .cover .what {
    margin-top: auto;
    padding-top: 14px;
    border-top: 2px solid #ffffff55;
    font-size: 16px;
  }

  .sheet {
    padding: 0 20px 8px;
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
  .inlay {
    grid-template-columns: 350px minmax(0, 1fr);
  }

  .cover {
    border-radius: 6px 0 0 6px;
  }

  .ways .list {
    columns: 3;
  }
}
</style>
