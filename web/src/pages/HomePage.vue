<script setup lang="ts">
import BrowseLists from '../components/BrowseLists.vue';
import { connectLink, home } from '../state/address.ts';
import { opener } from '../state/atlas.ts';
import { wide } from '../state/screen.ts';
</script>

<template>
  <Teleport defer to="#lead" :disabled="wide">
    <section v-if="home" class="opener">
      <p class="small">The story on the map</p>
      <h2>{{ opener.title }}</h2>
      <p>{{ opener.summary }}</p>
      <div class="row">
        <a class="go" :href="`#/story/${opener.slug}`">Read the story</a>
        <a class="go alt" :href="connectLink">Connect two acts</a>
      </div>
    </section>
  </Teleport>
  <BrowseLists />
</template>
