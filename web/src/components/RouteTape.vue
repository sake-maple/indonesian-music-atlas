<script setup lang="ts">
// Two reels, with the route as the tape between them. Read in order, the names and links make one sentence.
import { computed } from 'vue';
import type { Step } from '../lib/api.ts';
import { hop } from '../lib/credits.ts';
import { link } from '../state/address.ts';
import { words, type Hop } from '../state/atlas.ts';
import CreditMarks from './CreditMarks.vue';

/** Without hops there is no tape: only the two reels, which turn while the route is being looked for. */
const props = defineProps<{ stops: Step[]; hops: Hop[]; turning?: boolean }>();
const between = computed(() => props.stops.length - 2);
const wide = computed(() => ({
  '--n': Math.max(1, between.value),
  '--legs': props.stops.length - 1,
  '--columns':
    between.value > 2
      ? `var(--d) repeat(${between.value},minmax(0,1fr)) var(--d)`
      : `repeat(${props.stops.length},1fr)`,
}));
</script>

<template>
  <ol class="route" :class="{ short: between <= 6, many: between > 4, turning, empty: !hops.length }" :style="wide">
    <li
      v-for="(s, i) in stops"
      :key="i"
      :class="{
        reel: !i || i === stops.length - 1,
        last: i === stops.length - 1,
        long: s.name.length > 18,
        record: s.type === 'release',
        member: hops[i] && !hops[i]!.edge.link,
        after: hops[i - 1] && !hops[i - 1]!.edge.link,
      }"
      :style="{ '--i': i }"
    >
      <a v-if="s.id" class="stop" :href="link(s)">{{ s.name }}</a><span v-else class="stop">?</span>
      <i class="mark">{{ s.type === 'release' ? (s.year ?? '?') : '' }}</i>
      <span v-if="hops[i]" class="how"
        ><span
          >{{ hop(hops[i]!.edge.link, hops[i]!.forward, words)
          }}<CreditMarks
            :unverified="hops[i]!.edge.link?.verified === false"
            :edition="hops[i]!.edge.link?.edition" /></span
      ></span>
    </li>
  </ol>
</template>

<style>
.route {
  --leg: calc(1.2s/var(--legs));
  list-style: none;
  margin: 0 auto;
  padding: 22px 14px 6px 16px;
  max-width: 560px;
  color: #fff;
}

.route li {
  --at: calc(var(--i) * var(--leg));
  position: relative;
  min-height: 78px;
  padding: 0 0 26px 88px;
}

.route .stop {
  display: block;
  font: 900 31px/0.95 var(--big);
  text-decoration: none;
  overflow-wrap: break-word;
}

.route a.stop:hover {
  text-decoration: underline;
}

.route :focus-visible {
  outline-color: #fff;
}

.route .how {
  display: block;
  margin-top: 6px;
}

.route .unsure-tag {
  color: #ff9a6b;
}

.route .mark {
  position: absolute;
  z-index: 1;
  left: 18px;
  top: -3px;
  width: 36px;
  height: 36px;
  border: 7px solid var(--hot);
  border-radius: 50%;
  background: #fff;
  font-style: normal;
  animation: pop 0.3s var(--spring) backwards;
  animation-delay: var(--at);
}

.route .record .mark {
  left: -1px;
  top: -5px;
  width: 74px;
  height: 50px;
  border: 0;
  border-radius: 5px;
  padding-top: 5px;
  text-align: center;
  font: 900 19px/20px var(--big);
  color: #1c1358;
  background:
    radial-gradient(circle at 21px 37px, #ffb3cf 3px, #1c1358 4px 8px, #0000 9px),
    radial-gradient(circle at 53px 37px, #ffb3cf 3px, #1c1358 4px 8px, #0000 9px),
    linear-gradient(#fff, #fff) 50% 6px/62px 18px no-repeat var(--hot);
}

/* The tape to the next stop. */
.route li:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 32px;
  top: 14px;
  bottom: -14px;
  border-left: 7px solid #ffb3cf;
  animation: down var(--leg) linear backwards;
  animation-delay: var(--at);
}

.route li.member::before {
  border-left-style: dotted;
}

.route.empty li::before {
  display: none;
}

.route .reel .stop {
  display: flex;
  align-items: center;
  font-size: 38px;
  min-height: 58px;
}

/* A reel: wound tape, then a hub with six teeth. The teeth turn, the name doesn't. */
.route .reel .mark {
  left: 0;
  top: -6px;
  width: 72px;
  height: 72px;
  border: 0;
  animation: none;
  background: radial-gradient(#fff 45%, #0000 46%), repeating-radial-gradient(#ffb3cf 0 7%, #a8618f 7.5% 8.5%);
}

.route .reel .mark::before {
  content: '';
  position: absolute;
  inset: 19%;
  border-radius: 50%;
  background: repeating-conic-gradient(from -11deg, #1c1358 0 22deg, #0000 0 60deg);
  mask: radial-gradient(#0000 48%, #000 49%);
  animation: turn 1.3s cubic-bezier(0.4, 0.1, 0.3, 1);
}

.route.empty .reel .mark::before {
  animation: none;
}

.route.turning .reel .mark::before {
  animation: turn 1.1s linear infinite;
}

@keyframes turn {
  from {
    transform: rotate(-360deg);
  }
}

@keyframes unwind {
  from {
    transform: scale(1.09);
  }
}

@keyframes wound {
  from {
    transform: scale(0.86);
  }
}

/* From left to right when there is room. Every stop draws the tape up to its own edges. */
@media (min-width: 1180px) {
  .route.short {
    --d: 280px;
    --y: calc(var(--d) + 58px);
    --w: min(260px, calc((100vw - 120px - 2 * var(--d)) / var(--n) - 14px));
    display: grid;
    grid-template-columns: var(--columns);
    max-width: none;
    padding: 26px 28px 24px;
  }

  .route.short.many {
    --d: 220px;
  }

  .short li {
    padding: 0;
    text-align: center;
  }

  .short .stop {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    height: calc(var(--y) - 34px);
    font-size: 32px;
  }

  .short.many .stop {
    font-size: 27px;
  }

  .short .mark {
    left: calc(50% - 23px);
    top: calc(var(--y) - 23px);
    width: 46px;
    height: 46px;
  }

  .short .record .mark {
    left: calc(50% - 37px);
    top: calc(var(--y) - 25px);
  }

  .short li:not(.reel) .stop {
    padding-bottom: 4px;
  }

  .short .reel .stop {
    position: relative;
    z-index: 2;
    align-items: center;
    width: var(--d);
    height: var(--d);
    margin: 0 auto calc(var(--y) - 34px - var(--d));
    padding: 0 calc(var(--d) * 0.2);
    font-size: calc(var(--d) * 0.14);
    line-height: 0.92;
    color: #1c1358;
  }

  .short .reel.long .stop {
    font-size: calc(var(--d) * 0.1);
  }

  .short .reel .mark {
    left: calc(50% - var(--d) / 2);
    top: 0;
    width: var(--d);
    height: var(--d);
    animation: unwind 1.3s ease-out;
    background: radial-gradient(#fff 51%, #0000 51.5%), repeating-radial-gradient(#ffb3cf 0 5.4%, #a8618f 5.7% 6.1%);
  }

  .short .reel.last .mark {
    animation-name: wound;
  }

  .short.empty .reel .mark {
    animation: none;
  }

  .short .reel .mark::before {
    inset: 14.5%;
    background: repeating-conic-gradient(from -4deg, #1c1358 0 8deg, #0000 0 60deg);
    mask: radial-gradient(#0000 62.5%, #000 63%);
  }

  .route.short li:not(.reel)::before,
  .short:not(.empty) li:not(.reel)::after {
    content: '';
    position: absolute;
    top: calc(var(--y) - 4px);
    bottom: auto;
    border: 0;
    border-top: 7px solid #ffb3cf;
    animation: along calc(var(--leg) / 2) linear backwards;
  }

  .route.short li:not(.reel)::before {
    left: 0;
    right: 50%;
    animation-delay: calc(var(--at) - var(--leg) / 2);
  }

  .route.short li:not(.reel)::after {
    left: 50%;
    right: 0;
    animation-delay: var(--at);
  }

  .route.short li.after:not(.reel)::before,
  .route.short li.member:not(.reel)::after {
    height: 7px;
    border: 0;
    background: radial-gradient(circle, #ffb3cf 3.2px, #0000 3.7px) 0 0/16px 7px round;
  }

  /* Down from the first reel and round the corner, and back up to the last one. */
  .route.short:not(.empty) .reel::before {
    content: '';
    position: absolute;
    display: block;
    top: calc(var(--d) - 2px);
    bottom: auto;
    height: calc(var(--y) - var(--d) - 2px);
    border: 0 solid #ffb3cf;
    border-bottom-width: 7px;
    animation: along calc(var(--leg) / 2) linear backwards;
  }

  .route.short:not(.empty) .reel:not(.last)::before {
    left: calc(50% - 4px);
    right: 0;
    border-left-width: 7px;
    border-bottom-left-radius: 42px;
    animation-delay: 0s;
  }

  .route.short:not(.empty) .reel.last::before {
    left: 0;
    right: calc(50% - 4px);
    border-right-width: 7px;
    border-bottom-right-radius: 42px;
    animation-delay: calc(var(--at) - var(--leg) / 2);
  }

  .route.short:not(.empty) .reel.member::before,
  .route.short:not(.empty) .reel.last.after::before {
    border-style: dotted;
  }

  .short .how {
    position: relative;
    left: 50%;
    margin: 0;
    padding-top: 62px;
    line-height: 1.3;
  }

  .short .how > span {
    display: inline-block;
    max-width: var(--w);
    margin: 0 -40px;
  }
}
</style>
