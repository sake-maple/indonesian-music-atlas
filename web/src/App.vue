<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue';
import AtlasMap from './layout/AtlasMap.vue';
import SiteFooter from './layout/SiteFooter.vue';
import SiteHeader from './layout/SiteHeader.vue';
import AboutPage from './pages/AboutPage.vue';
import ArtistPage from './pages/ArtistPage.vue';
import BuiltPage from './pages/BuiltPage.vue';
import ConnectPage from './pages/ConnectPage.vue';
import DayPage from './pages/DayPage.vue';
import DuplicatesPage from './pages/DuplicatesPage.vue';
import NewPage from './pages/NewPage.vue';
import GroupPage from './pages/GroupPage.vue';
import TroubleNote from './components/TroubleNote.vue';
import HomePage from './pages/HomePage.vue';
import MapPage from './pages/MapPage.vue';
import RecordPage from './pages/RecordPage.vue';
import SongPage from './pages/SongPage.vue';
import StoriesPage from './pages/StoriesPage.vue';
import { at } from './state/address.ts';
import { arrive, leave, saveOnExit } from './state/place.ts';
import { settle, turn } from './state/turn.ts';
import {
  artist,
  day,
  failed,
  frame,
  full,
  graph,
  group,
  load,
  loading,
  news,
  opened,
  pairs,
  problem,
  release,
  search,
  song,
  start,
  story,
  title,
  tries,
  whole,
  words,
} from './state/atlas.ts';

const panel = useTemplateRef('panel');
let before = '', // the page that was open
  shown = ''; // its address
/** Puts a page on the screen. show: changes the data, or returns false if a newer click has replaced it. */
async function change(show: () => boolean) {
  const { page } = at.value,
    update = async () => {
      if (!show()) return undefined;
      document.title = [title.value, 'Indonesian Music Atlas'].filter(Boolean).join(' · ');
      document.documentElement.lang = frame.value.lang;
      const place = arrive();
      // Changing a route keeps your place, because the boxes are still there. Another new page starts at the top.
      const stay = !place && page === 'route' && before === page;
      before = page || 'home';
      shown = location.pathname;
      await nextTick();
      if (!stay) {
        panel.value?.scrollTo(0, place?.panel ?? 0);
        scrollTo(0, place?.page ?? 0);
      }
      if (place && panel.value) settle(panel.value);
      return { back: !!place };
    };
  // A route and the whole map move by themselves.
  const still = !before || !panel.value || (before === page && ['route', 'map'].includes(page));
  return still ? update() : turn(panel.value!, shown, location.pathname, update);
}
async function go() {
  leave(panel.value);
  const arriving = !before,
    { page, id } = at.value,
    loaded = load();
  // Connect shows that it is searching, but not when the route is there right away.
  if (page === 'route' && before && before !== page) {
    const slow = new Promise<true>((r) => setTimeout(() => r(true), 300));
    if ((await Promise.race([loaded, slow])) === true) await change(search);
  }
  const show = await loaded;
  if (!show || !(await change(show))) return;
  // The link that was clicked is often gone now. Go on from the new heading, not from the start of the document.
  // An act chosen on the map is at the top of the panel, also when its link in the index is still there.
  const picked = page === 'map' && !!id;
  if (arriving || !(picked || [document.body, panel.value].includes(document.activeElement as HTMLElement))) return;
  const heading = !page || (page === 'map' && !picked) ? null : panel.value?.querySelector('h2');
  if (heading) heading.tabIndex = -1;
  (heading ?? panel.value)?.focus({ preventScroll: true });
}
watch([at, tries], go);
onMounted(go);
saveOnExit(() => panel.value);
</script>

<template>
  <SiteHeader />
  <AtlasMap />

  <main ref="panel" class="panel" :class="{ full: full }" tabindex="-1" :lang="words.lang" :aria-busy="loading">
    <p v-if="graph && words.lang !== frame.lang" class="small only" :lang="frame.lang">{{ frame.onlyEnglish }}</p>
    <TroubleNote v-if="failed && !graph" :text="failed" />
    <p v-else-if="!graph || !start">{{ frame.opening }}</p>
    <ConnectPage v-else-if="opened.page === 'route'" />
    <template v-else>
      <TroubleNote v-if="problem" :text="problem" />
      <ArtistPage v-else-if="artist" :artist="artist" />
      <RecordPage v-else-if="release" :release="release" />
      <SongPage v-else-if="song" :song="song" />
      <DuplicatesPage v-else-if="pairs" :pairs="pairs" />
      <NewPage v-else-if="news" :news="news" :heading="title!" />
      <DayPage v-else-if="day" :day="day" :heading="title!" />
      <GroupPage v-else-if="group" :group="group" />
      <StoriesPage v-else-if="story || opened.page === 'stories'" />
      <AboutPage v-else-if="opened.page === 'about'" />
      <BuiltPage v-else-if="opened.page === 'how-it-was-built'" />
      <MapPage v-else-if="opened.page === 'map' && whole" :whole="whole" />
      <HomePage v-else />
    </template>
    <SiteFooter />
  </main>
  <p class="winding" role="status">
    <span v-if="loading"><i></i><i></i>{{ frame.loading }}</span>
  </p>
</template>

<style>
/* A small tape at the bottom of the screen, while the next page takes a while. */
.winding {
  position: fixed;
  z-index: 4;
  bottom: 20px;
  left: 0;
  right: 0;
  margin: 0;
  display: grid;
  justify-items: center;
  pointer-events: none;
}

.winding span {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px 10px 12px;
  border: 2px solid #1c1358;
  border-radius: 6px;
  background: var(--hot);
  color: #1c1358;
  font-weight: 800;
  animation: rise 0.2s ease-out;
}

.winding i {
  width: 20px;
  height: 20px;
  border: 2px solid #1c1358;
  border-radius: 50%;
  background: repeating-conic-gradient(#fff 0 30deg, #1c1358 0 60deg);
  animation: wind 1.2s linear infinite;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
}
</style>
