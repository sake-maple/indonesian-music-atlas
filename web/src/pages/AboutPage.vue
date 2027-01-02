<script setup lang="ts">
import { connectLink, local } from '../state/address.ts';
</script>

<template>
  <header class="opening">
    <h2>About the atlas</h2>
    <p>
      Bands share members, singers guest on each other's records, and the same producers and players turn up everywhere.
      This atlas draws those links for Indonesian music, from 1920s recordings to today: over 13,000 acts on one map.
    </p>
  </header>
  <div class="leaf">
    <section>
      <p>
        Made by
        <a class="name" href="https://github.com/sake-maple" target="_blank" rel="me noopener">「ＲＩＣＫ」</a> as a
        personal project.
      </p>
      <h2>Ways in</h2>
      <ul class="rows">
        <li>
          <a :href="local('/')">Explore</a
          ><span class="small">Start from an act, decade or genre, and click your way from one to the next.</span>
        </li>
        <li>
          <a :href="connectLink">Connect</a
          ><span class="small">Pick two names and see the records and people between them.</span>
        </li>
        <li>
          <a :href="local('/stories')">Stories</a
          ><span class="small">Short tales of who worked with whom, each with a chart.</span>
        </li>
        <li><a :href="local('/map')">Whole map</a><span class="small">Every act at once.</span></li>
      </ul>
    </section>
    <section>
      <h2>How it's made</h2>
      <p>
        The credits come from the data that Discogs publishes every month. An act is in if its Discogs profile says it's
        Indonesian. If the profile doesn't say, it's in when at least half its releases came out in Indonesia. Foreign
        acts show up only where they share a record with one of these.
      </p>
      <p>
        The site is built with TypeScript, Vue, D3, Fastify and PostgreSQL. See how a route is found, and which problems
        were worth solving.
      </p>
      <p class="row"><a class="go" :href="local('/how-it-was-built')">How it was built</a></p>
      <h2>Something wrong or missing?</h2>
      <p>
        The atlas only knows what people have added to Discogs. Fix it there, and it will show here after a later
        monthly update.
      </p>
    </section>
  </div>
</template>
