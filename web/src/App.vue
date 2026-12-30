<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue';
import AtlasMap from './layout/AtlasMap.vue';
import MapKey from './layout/MapKey.vue';
import SiteFooter from './layout/SiteFooter.vue';
import SiteHeader from './layout/SiteHeader.vue';
import AboutPage from './pages/AboutPage.vue';
import ArtistPage from './pages/ArtistPage.vue';
import ConnectPage from './pages/ConnectPage.vue';
import DuplicatesPage from './pages/DuplicatesPage.vue';
import GroupPage from './pages/GroupPage.vue';
import HomePage from './pages/HomePage.vue';
import MapPage from './pages/MapPage.vue';
import RecordPage from './pages/RecordPage.vue';
import StoriesPage from './pages/StoriesPage.vue';
import { at, connecting, home, telling } from './state/address.ts';
import { artist, failed, graph, group, load, pairs, problem, release, start, title, whole } from './state/atlas.ts';

const panel = useTemplateRef('panel');
let before = ''; // the page that was open
async function go() {
  if (!await load()) return;
  const { page } = at.value;
  document.title = [title.value, 'Indonesian Music Atlas'].filter(Boolean).join(' · ');
  // Changing a route keeps your place, because the boxes are still there. A new page starts at the top.
  if (page !== 'route' || before !== page) { panel.value?.scrollTo(0, 0); scrollTo(0, 0); }
  // The link that was clicked is often gone now. Go on from the new heading, not from the start of the document.
  const arriving = !before;
  before = page || 'explore';
  await nextTick();
  if (arriving || document.activeElement !== document.body) return;
  const heading = ['', 'explore', 'map', 'stories'].includes(page) ? null : panel.value?.querySelector('h2');
  if (heading) heading.tabIndex = -1;
  (heading ?? panel.value)?.focus({ preventScroll: true });
}
watch(at, go);
onMounted(go);
</script>

<template>
  <SiteHeader />
  <div id="lead"></div>
  <p v-if="home" class="pitch">See who played on whose record</p>
  <p v-else-if="group" class="pitch">{{ group.name }}: who links to whom</p>
  <AtlasMap />
  <MapKey v-if="graph && at.page !== 'map'" :graph="graph" />

  <main ref="panel" class="panel" tabindex="-1">
    <p v-if="failed" role="alert">{{ failed }}</p>
    <p v-else-if="!graph || !start">Loading the map…</p>
    <ConnectPage v-else-if="connecting" />
    <StoriesPage v-else-if="telling" />
    <AboutPage v-else-if="at.page === 'about'" />
    <template v-else>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <ArtistPage v-if="artist" :artist="artist" />
      <RecordPage v-else-if="release" :release="release" />
      <DuplicatesPage v-else-if="pairs" :pairs="pairs" />
      <GroupPage v-else-if="group" :group="group" />
      <MapPage v-else-if="at.page === 'map' && whole" :whole="whole" />
      <HomePage v-else />
    </template>
    <SiteFooter />
  </main>
</template>
