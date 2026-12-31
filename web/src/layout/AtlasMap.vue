<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue';
import { createMap } from '../map/map.ts';
import { createWhole } from '../map/whole.ts';
import { at, link, open } from '../state/address.ts';
import { full, pointed, shown, whole } from '../state/atlas.ts';

const svg = useTemplateRef('svg'), canvas = useTemplateRef('canvas');
let map: ReturnType<typeof createMap> | undefined, wholeMap: ReturnType<typeof createWhole> | undefined;
onMounted(() => { map = createMap(svg.value!, (n) => open(link(n))); });
// At once, while the map still has its old size: on a small screen it is about to be hidden.
watch(shown, async (s) => {
  if (!s || full.value) return;
  if (!svg.value!.clientWidth) await nextTick(); // hidden until now, so it has no size yet
  if (s === shown.value) map?.show(s);
}, { flush: 'sync' });
watch(pointed, (id) => wholeMap?.point(id));
watch(canvas, (el) => {
  wholeMap?.stop();
  wholeMap = el && whole.value ? createWhole(el, whole.value, (id) => open(`#/artist/${id}`)) : undefined;
});
</script>

<template>
  <div v-show="!full" class="map" :class="{ less: at.page !== 'map' }">
    <canvas v-if="at.page === 'map' && whole" ref="canvas" role="img" aria-label="Map of every act. Search above for the same acts as text."></canvas>
    <svg v-show="at.page !== 'map'" ref="svg" role="img" aria-label="Map of records, bands and people. The panel holds the same information as text."></svg>
    <div class="tools">
      <template v-if="at.page === 'map' && whole">
        <button aria-label="Zoom out" @click="wholeMap?.zoom(1 / 1.8)">−</button>
        <button aria-label="Zoom in" @click="wholeMap?.zoom(1.8)">+</button>
      </template>
    </div>
  </div>
</template>

<style>
.map {
  position: relative;
  overflow: hidden;
  flex: none;
  height: max(180px, 42svh);
  background: var(--night);
}

.map.less {
  height: max(180px, 32svh);
}

.map svg,
.map canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
}

.map canvas {
  background: var(--night);
  border-radius: inherit;
}

.edge {
  stroke: #ffb3cf;
  stroke-opacity: 0.3;
  stroke-width: 1.2;
}

.few .edge {
  stroke-opacity: 0.7;
}

.edge.late {
  stroke: #ff9a6b;
  stroke-opacity: 0.95;
}

.edge.unsure {
  stroke-dasharray: 5 5;
}

.edge.member {
  stroke-opacity: 0.8;
  stroke-width: 3;
  stroke-dasharray: 0 7;
  stroke-linecap: round;
}

.edge[pathLength] {
  animation: draw 0.7s ease-out;
}

/* The record is at the end of the line. */
@keyframes draw {
  from {
    stroke-dasharray: 0 1 0 0;
  }

  to {
    stroke-dasharray: 0 0 1 0;
  }
}

.map text {
  font-size: 14px;
  font-weight: 700;
  text-anchor: middle;
  paint-order: stroke;
  stroke: var(--night);
  stroke-width: 4px;
  stroke-linejoin: round;
  pointer-events: none;
}

.edition {
  fill: #ff9a6b;
}

.node {
  cursor: pointer;
}

.node .lab {
  fill: #fff;
  pointer-events: auto;
}

.map .node .yr {
  fill: #1c1358;
  stroke: none;
  font: 900 12px/1 var(--big);
}

.tiny .yr {
  display: none;
}

.node .reel {
  transform-box: fill-box;
  transform-origin: center;
}

.node:hover .reel {
  animation: wind 1.2s linear infinite;
}

@keyframes wind {
  to {
    transform: rotate(360deg);
  }
}

.tools {
  position: absolute;
  right: 12px;
  bottom: 12px;
  display: flex;
  gap: 6px;
}

.tools > * {
  min-width: 48px;
  min-height: 48px;
  border: 0;
  border-radius: 5px;
  padding: 0 16px;
  background: #fff;
  color: #1c1358;
  font-weight: 800;
  display: grid;
  place-items: center;
  text-decoration: none;
}

.map :focus-visible {
  outline-color: #fff;
}

@media (max-width: 859.9px) {
  .map svg {
    touch-action: pan-y;
  }
}

@media (min-width: 860px) {
  .map,
  .map.less {
    height: auto;
    grid-area: 3/1;
    background: none;
    border-radius: 6px 0 0 6px;
  }
}
</style>
