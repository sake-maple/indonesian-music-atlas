<script setup lang="ts">
// Plays back how Connect found one route, a round at a time.
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { dots, placer, ROUNDS, STOPS } from '../map/rounds.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LAST = ROUNDS.length;
const round = ref(calm ? LAST : 0),
  playing = ref(false),
  width = ref(0);
const stage = useTemplateRef('stage');

const wide = computed(() => width.value > 700),
  height = computed(() => (wide.value ? 400 : 600)),
  place = computed(() => placer(width.value, height.value, wide.value));
const found = computed(() =>
  dots(place.value).map((list) => ({ list, r: list.length > 500 ? 1.7 : list.length > 100 ? 2.6 : 3.6 })),
);
const stops = computed(() =>
  STOPS.map((s, i) => {
    const { x, y } = place.value(s.along, s.across),
      end = !s.round;
    const side = s.right ? 1 : -1;
    const name = wide.value
      ? {
          x,
          y: y + (s.below ? (end ? 40 : 34) : end ? -44 : -20),
          anchor: [0, 4].includes(i) ? 'start' : i === STOPS.length - 1 ? 'end' : 'middle',
        }
      : { x: x + side * (end ? 22 : 16), y: y + 7 - (s.name.length - 1) * 8, anchor: s.right ? 'start' : 'end' };
    return { ...s, x, y, r: end ? 13 : 8, label: name };
  }),
);
const line = computed(() => stops.value.map((s) => `${s.x},${s.y}`).join(' '));
const text = computed(() =>
  round.value ? `Round ${round.value}. ${ROUNDS[round.value - 1]!.text}` : 'Two ends, and nothing read yet.',
);

let timer = 0;
function pause() {
  clearInterval(timer);
  playing.value = false;
}
function step() {
  round.value = round.value === LAST ? 0 : round.value + 1;
}
function next() {
  pause();
  step();
}
function play() {
  if (playing.value) return pause();
  if (round.value === LAST) round.value = 0;
  playing.value = true;
  step();
  timer = window.setInterval(() => {
    step();
    if (round.value === LAST) pause();
  }, 2200);
}

const sizes = new ResizeObserver(([e]) => {
  width.value = Math.round(e!.contentRect.width);
});
// Starts by itself once, when most of it is on the screen.
const seen = new IntersectionObserver(
  ([e]) => {
    if (!e!.isIntersecting) return;
    seen.disconnect();
    if (!round.value && !playing.value) play();
  },
  { threshold: 0.6 },
);
onMounted(() => {
  sizes.observe(stage.value!);
  if (!calm) seen.observe(stage.value!);
});
onBeforeUnmount(() => {
  pause();
  sizes.disconnect();
  seen.disconnect();
});
</script>

<template>
  <div class="hunt" :class="{ met: round === LAST }">
    <div ref="stage" class="stage">
      <svg
        v-if="width"
        :viewBox="`0 0 ${width} ${height}`"
        role="img"
        aria-label="Dots spread out from both bands, round by round, until both sides reach Superdigi. The route: God Bless, Eet Sjahranie, Superdigi, Fariz RM, Album Vakansi, White Shoes And The Couples Company."
      >
        <g v-for="(f, i) in found" :key="i" class="found" :class="[`end-${ROUNDS[i]!.end}`, { off: i >= round }]">
          <circle v-for="(d, j) in f.list" :key="j" :cx="d.x" :cy="d.y" :r="f.r" />
        </g>
        <polyline :points="line" pathLength="1" />
        <g v-for="s in stops" :key="s.along" class="stopped" :class="[`end-${s.end}`, { off: s.round > round }]">
          <circle :cx="s.x" :cy="s.y" :r="s.r" />
          <text
            v-for="(words, i) in s.name"
            :key="i"
            :x="s.label.x"
            :y="s.label.y + i * 20"
            :text-anchor="s.label.anchor"
          >
            {{ words }}
          </text>
        </g>
      </svg>
    </div>
    <p class="told" :aria-live="playing ? 'off' : 'polite'">{{ text }}</p>
    <div class="row">
      <button class="go" @click="next">{{ round === LAST ? 'Start again' : 'Next round' }}</button>
      <button class="go quiet" @click="play">{{ playing ? 'Pause' : 'Play it all' }}</button>
    </div>
  </div>
</template>

<style>
.stage {
  height: 600px;
  margin: 12px 0 4px;
}

.stage svg {
  display: block;
  width: 100%;
  height: 100%;
}

.stage .end-0 {
  --side-colour: #ff7a3d;
}

.stage .end-1 {
  --side-colour: #ffb3cf;
}

.found circle {
  fill: var(--side-colour);
  transition: opacity 0.35s;
}

/* Not all at once. */
.found circle:nth-child(3n) {
  transition-delay: 0.15s;
}

.found circle:nth-child(3n + 1) {
  transition-delay: 0.3s;
}

.met .found circle {
  opacity: 0.32;
}

.stage .found.off circle,
.stage .stopped.off {
  opacity: 0;
}

.stopped {
  transition: opacity 0.35s;
}

.stopped circle {
  fill: #fff;
  stroke: var(--side-colour);
  stroke-width: 5;
}

.stopped text {
  font: 900 21px/1 var(--big);
  fill: #fff;
  paint-order: stroke;
  stroke: var(--night);
  stroke-width: 6px;
  stroke-linejoin: round;
}

.stage polyline {
  fill: none;
  stroke: #fff;
  stroke-width: 5;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  opacity: 0;
}

.met .stage polyline {
  opacity: 1;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 1.1s;
}

.told {
  min-height: 4.4em;
  margin: 0;
  max-width: 62ch;
  font-weight: 600;
}

.hunt .quiet {
  background: #3b2f8c;
  color: #ffe4ef;
}

@media (min-width: 860px) {
  .told {
    min-height: 3em;
  }
}

/* In step with "wide" above: the stage is wider than 700 px from here on. */
@media (min-width: 772px) {
  .stage {
    height: 400px;
  }
}
</style>
