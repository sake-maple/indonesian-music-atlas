<script setup lang="ts">
// Acts as cassettes on a shelf, with an arc between two that are linked. On a small screen they lie on their side.
import { computed, ref } from 'vue';
import { count } from '../lib/words.ts';
import { shelf } from '../map/shelf.ts';
import type { Graph } from '../map/graph.ts';
import { wide } from '../state/screen.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ acts: { id: number; name: string; records: number }[]; graph: Graph }>();
const all = computed(() => shelf(props.acts, props.graph.edges));
const over = ref(-1); // the cassette pointed at
const beside = computed(
  () => new Set(all.value.arcs.flatMap((a) => (a.from === over.value ? [a.to] : a.to === over.value ? [a.from] : []))),
);
const tallest = computed(() => Math.max(0, ...all.value.arcs.map((a) => a.high)));
/** A curve gets three quarters of the way to its handles. */
const paths = computed(() =>
  all.value.arcs.map((a) => {
    const far = a.high / 0.75,
      [x, y] = [all.value.tapes[a.from]!.at, all.value.tapes[a.to]!.at],
      end = tallest.value;
    return {
      ...a,
      d: wide.value
        ? `M${x} ${end}C${x} ${end - far},${y} ${end - far},${y} ${end}`
        : `M0 ${a.from + 0.5}C${far} ${a.from + 0.5},${far} ${a.to + 0.5},0 ${a.to + 0.5}`,
    };
  }),
);
</script>

<template>
  <div
    class="rack"
    :class="{ busy: over >= 0, linked: tallest }"
    :style="{ '--n': all.tapes.length, '--tall': tallest / 100 }"
  >
    <svg
      v-if="tallest"
      :viewBox="wide ? `0 0 ${all.total} ${tallest}` : `0 0 100 ${all.tapes.length}`"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        v-for="(p, i) in paths"
        :key="p.key"
        :d="p.d"
        :class="{ member: p.member, on: p.from === over || p.to === over }"
        :style="{ '--i': i }"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <ol>
      <li
        v-for="(t, i) in all.tapes"
        :key="t.id"
        :class="{ alone: !t.linked, on: i === over, beside: beside.has(i) }"
        :style="{ '--i': i, flexGrow: t.size }"
      >
        <a
          :href="local(`/artist/${t.id}`)"
          :title="t.name"
          :aria-label="`${t.name}, ${count(t.records, 'record')}`"
          @pointerenter="
            (e) => {
              if (e.pointerType === 'mouse') over = i;
            }
          "
          @pointerleave="over = -1"
          @focus="over = i"
          @blur="over = -1"
          ><b>{{ t.name }}</b
          ><span>{{ t.records }}</span></a
        >
      </li>
    </ol>
  </div>
</template>

<style>
.rack {
  position: relative;
  margin: 18px 0 0;
}

.rack.linked {
  padding-right: 104px;
}

.rack ol {
  list-style: none;
  margin: 0;
  padding: 0;
}

.rack li {
  --c: light-dark(#1c1358, #4a3d9c);
  --t: #fff;
  position: relative;
  height: 42px;
  padding: 1.5px 0;
  transition: opacity 0.16s;
}

.rack li:nth-child(3n + 2) {
  --c: #00735c;
}

.rack li:nth-child(3n) {
  --c: var(--hot);
  --t: #1c1358;
}

.rack li.alone {
  --c: var(--card);
  --t: var(--ink);
}

.rack a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 100%;
  padding: 0 12px 0 10px;
  border-radius: 4px;
  background: var(--c);
  color: var(--t);
  text-decoration: none;
  animation: shelve 0.35s var(--spring) backwards;
  animation-delay: calc(var(--i) * 14ms);
  transition: transform 0.2s var(--spring);
}

.rack b {
  font: 800 21px/1.1 var(--big);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rack span {
  font-size: 14px;
  font-weight: 700;
}

.rack li:not(.alone) a::after {
  content: '';
  position: absolute;
  z-index: 1;
  right: -8px;
  top: calc(50% - 8px);
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 3px solid var(--tape);
  background: var(--hot);
  box-sizing: border-box;
}

.rack svg {
  position: absolute;
  right: 0;
  top: 0;
  width: 104px;
  height: 100%;
  overflow: visible;
}

.rack path {
  fill: none;
  stroke: var(--tape);
  stroke-width: 2.5;
  transition:
    stroke-width 0.16s,
    opacity 0.16s;
  animation: grow 0.5s ease-out backwards;
  animation-delay: calc(0.35s + var(--i) * 12ms);
}

.rack .member {
  stroke-width: 4;
  stroke-dasharray: 0 8;
  stroke-linecap: round;
}

.rack path.on {
  stroke-width: 5.5;
}

.rack .member.on {
  stroke-width: 7;
  stroke-dasharray: 0 11;
}

.busy path:not(.on) {
  opacity: 0.15;
}

.busy li:not(.on, .beside) {
  opacity: 0.4;
}

@keyframes shelve {
  from {
    opacity: 0;
    transform: translateX(-24px);
  }
}

@keyframes grow {
  from {
    transform: scaleX(0);
  }
}

@media (min-width: 860px) {
  .rack.linked {
    padding: calc(290px * var(--tall)) 0 0;
  }

  .rack {
    max-width: calc(var(--n) * 72px);
  }

  .rack ol {
    display: flex;
  }

  .rack li {
    flex: 1 1 0;
    height: 246px;
    padding: 0 1.5px;
  }

  .rack a {
    writing-mode: vertical-rl;
    text-orientation: sideways; /* or the turn below puts Japanese and Chinese names upside down */
    transform: rotate(180deg);
    height: 100%;
    width: 100%;
    padding: 12px 0 16px;
    justify-content: space-between;
    animation-name: shelve-up;
  }

  .rack span {
    writing-mode: horizontal-tb;
    transform: rotate(180deg);
    font-size: 13px;
  }

  .rack li:not(.alone) a::after {
    right: auto;
    left: calc(50% - 8px);
    top: auto;
    bottom: -8px;
  }

  .rack li.on a {
    transform: translateY(-8px) rotate(180deg);
  }

  .rack svg {
    left: 0;
    width: 100%;
    height: calc(290px * var(--tall));
  }

  .rack path {
    transform-origin: 0 100%;
    animation-name: grow-up;
  }

  @keyframes shelve-up {
    from {
      opacity: 0;
      transform: translateY(40px) rotate(180deg);
    }
  }

  @keyframes grow-up {
    from {
      transform: scaleY(0);
    }
  }
}
</style>
