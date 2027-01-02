<script setup lang="ts">
// A few records that came out on today's date, for the opening page. It looks like the strip of NewStrip.vue, in green.
// The page doesn't wait for them, because the first visitor of a day may have to wake the database.
import { computed, shallowRef } from 'vue';
import { todayHere } from '../lib/day.ts';
import { getDay, today as found, words } from '../state/atlas.ts';
import { local } from '../state/address.ts';

const today = todayHere();
const failed = shallowRef(false);
// Kept for Back, so that the page is as high as it was.
if (found.value?.day !== today) {
  found.value = undefined;
  getDay(today).then(
    (d) => (found.value = d),
    () => (failed.value = true),
  );
}
const tapes = computed(() => found.value?.records.filter((r) => found.value!.picks.includes(r.id)));
</script>

<template>
  <section v-if="!failed && found?.records.length !== 0" class="strip wall today">
    <div>
      <h2>{{ words.onThisDay }}</h2>
      <p>
        <template v-if="found"
          >{{ words.records(found.records.length) }} <span class="more">{{ words.cameOut }}</span> {{ words.on }}
          {{ words.day(today) }}</template
        ><template v-else>{{ words.day(today) }}</template
        ><span class="more">.</span>
      </p>
    </div>
    <ul v-if="found">
      <li v-for="t in tapes" :key="t.id">
        <a :href="local(`/release/${t.id}`)"
          ><i class="tape">{{ t.year }}</i
          >{{ t.title }}</a
        >
        <span>{{ t.by.join(', ') }}</span>
      </li>
    </ul>
    <ul v-else aria-hidden="true">
      <li v-for="n in 5" :key="n"><i class="tape">&nbsp;</i></li>
    </ul>
    <a class="go" :href="local('/on-this-day')">{{ words.seeDay }}</a>
  </section>
</template>

<style>
.strip.today {
  background: #00735c;
  color: #fff;
}

/* As high as with titles, so that nothing below moves when they arrive. */
.strip.today ul {
  min-height: 150px;
}

.strip.today li span {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.strip.today .go {
  background: #fff;
  color: #1c1358;
}

.strip.today :focus-visible {
  outline-color: #fff;
}
</style>
