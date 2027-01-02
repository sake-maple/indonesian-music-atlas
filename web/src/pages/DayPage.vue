<script setup lang="ts">
// What came out on a day of the year, from old to new.
import { computed } from 'vue';
import DayPicker from '../components/DayPicker.vue';
import type { Day } from '../lib/api.ts';
import { some } from '../lib/credits.ts';
import { dayAfter, todayHere } from '../lib/day.ts';
import { local } from '../state/address.ts';
import { opened, words } from '../state/atlas.ts';

const props = defineProps<{ day: Day; heading: string }>();
const years = computed(() =>
  [...new Set(props.day.records.map((r) => r.year))].filter((_, i, all) => !i || i === all.length - 1),
);
const before = computed(() => dayAfter(props.day.day, -1));
const after = computed(() => dayAfter(props.day.day));
</script>

<template>
  <article :key="day.day" class="card act">
    <section class="front">
      <b class="year">{{ !opened.name ? words.day(day.day) : years.join('–') }}</b>
      <h2 :style="{ '--size': '104px' }">{{ heading }}</h2>
      <p v-if="day.records.length">
        <b>{{ words.records(day.records.length) }}</b>{{ words.date.came(words.day(day.day), years.map(String)) }}
      </p>
      <p v-else>{{ words.date.none }}</p>
      <p>{{ words.date.surely }}</p>
      <nav class="row days" :aria-label="words.date.others">
        <a class="go" :href="local(`/on-this-day/${before}`)">← {{ words.day(before) }}</a>
        <a class="go" :href="local(`/on-this-day/${after}`)">{{ words.day(after) }} →</a>
        <DayPicker :day="day.day" />
        <a v-if="day.day !== todayHere()" class="go" :href="local('/on-this-day')">{{ words.date.today }}</a>
      </nav>
    </section>
    <section v-if="day.records.length" class="credited wall">
      <h2>{{ words.date.order }}</h2>
      <ol>
        <li
          v-for="(r, i) in day.records"
          :key="r.id"
          :class="r.various ? 'track' : 'main'"
          :style="{ '--i': Math.min(i, 24) }"
        >
          <a :href="local(`/release/${r.id}`)"
            ><i class="tape">{{ r.year }}</i
            >{{ r.title }}</a
          >
          <span class="small">{{ r.various || !r.by.length ? words.date.various : some(r.by, 3, words) }}</span>
        </li>
      </ol>
    </section>
  </article>
</template>

<style>
.front .days .go {
  background: #fff;
}
</style>
