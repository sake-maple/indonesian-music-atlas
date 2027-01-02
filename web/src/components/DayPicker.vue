<script setup lang="ts">
// Picks a day of the year. Not the browser's own date field, because that one also wants a year.
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { computed, ref, watch } from 'vue';
import { daysOf, todayHere } from '../lib/day.ts';
import { local } from '../state/address.ts';
import { words } from '../state/atlas.ts';

const props = defineProps<{ day: string }>();
const open = ref(false),
  month = ref(1);
watch(open, () => (month.value = Number(props.day.slice(0, 2))));
const days = computed(() => daysOf(month.value));
const today = todayHere();
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger class="go">{{ words.date.pick }}</PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        class="calendar"
        :aria-label="words.date.pick"
        align="start"
        :side-offset="8"
        :collision-padding="12"
      >
        <div class="months" role="group" :aria-label="words.date.month">
          <button
            v-for="m in 12"
            :key="m"
            :aria-label="words.date.monthName(m)"
            :aria-pressed="m === month"
            @click="month = m"
          >
            {{ words.date.monthName(m).slice(0, 3) }}
          </button>
        </div>
        <div class="dates">
          <a
            v-for="d in days"
            :key="d"
            :href="local(`/on-this-day/${d}`)"
            :aria-label="words.day(d)"
            :aria-current="d === day ? 'page' : undefined"
            :class="{ now: d === today }"
            @click="open = false"
            >{{ Number(d.slice(3)) }}</a
          >
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style>
.calendar {
  z-index: 5;
  width: 320px;
  max-width: calc(100vw - 24px);
  padding: 10px;
  border: 2px solid var(--ink);
  border-radius: 6px;
  background: var(--card);
  color: var(--ink);
  animation: drop 0.16s ease-out;
}

/* All of them at once, so that any month is one click away. */
.calendar .months {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  margin-bottom: 8px;
  padding-bottom: 10px;
  border-bottom: 2px solid var(--line);
}

.calendar button {
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  background: var(--fill);
  font: 800 20px/1 var(--big);
}

.calendar .dates {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  align-content: start;
  min-height: 220px; /* February is as high as the others */
}

.calendar a {
  display: grid;
  place-items: center;
  height: 44px;
  border-radius: 5px;
  font-weight: 700;
  text-decoration: none;
}

.calendar .now {
  box-shadow: inset 0 0 0 2px var(--hot);
}

.calendar :is(a, button):hover {
  background: var(--hot);
  color: #1c1358;
}

.calendar :is([aria-current], [aria-pressed='true']) {
  background: var(--ink);
  color: var(--card);
}
</style>
