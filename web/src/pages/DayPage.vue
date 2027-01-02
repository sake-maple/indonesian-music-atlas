<script setup lang="ts">
// What came out on a day of the year, from old to new.
import { computed } from 'vue';
import DayPicker from '../components/DayPicker.vue';
import type { Day } from '../lib/api.ts';
import { some } from '../lib/credits.ts';
import { dayAfter, dayName, dayTitle, todayHere } from '../lib/day.ts';
import { count } from '../lib/words.ts';
import { local } from '../state/address.ts';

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
      <b class="year">{{ heading === dayTitle() ? dayName(day.day) : years.join('–') }}</b>
      <h2 :style="{ '--size': '104px' }">{{ heading }}</h2>
      <p v-if="day.records.length">
        <b>{{ count(day.records.length, 'record') }}</b> in the atlas came out on {{ dayName(day.day)
        }}{{ years.length > 1 ? `, from ${years.join(' to ')}` : '' }}.
      </p>
      <p v-else>No record in the atlas has this date.</p>
      <p>Most records on Discogs only have a year, so there were surely more. Full dates are rare before 2000.</p>
      <nav class="row days" aria-label="Other days">
        <a class="go" :href="local(`/on-this-day/${before}`)">← {{ dayName(before) }}</a>
        <a class="go" :href="local(`/on-this-day/${after}`)">{{ dayName(after) }} →</a>
        <DayPicker :day="day.day" />
        <a v-if="day.day !== todayHere()" class="go" :href="local('/on-this-day')">Today</a>
      </nav>
    </section>
    <section v-if="day.records.length" class="credited wall">
      <h2>From old to new</h2>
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
          <span class="small">{{ r.various || !r.by.length ? 'Various artists' : some(r.by, 3) }}</span>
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
