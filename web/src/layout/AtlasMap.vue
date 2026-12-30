<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue';
import { createMap } from '../map/map.ts';
import { createWhole } from '../map/whole.ts';
import { at, connecting, link, open } from '../state/address.ts';
import { front, group, opened, shown, whole } from '../state/atlas.ts';

const svg = useTemplateRef('svg'), canvas = useTemplateRef('canvas');
let map: ReturnType<typeof createMap> | undefined, wholeMap: ReturnType<typeof createWhole> | undefined;
onMounted(() => { map = createMap(svg.value!, (n) => open(link(n))); });
// At once, while the map still has its old size: on a small screen it is about to be hidden.
watch(shown, async (s) => {
  if (!s || front.value) return;
  if (!svg.value!.clientWidth) await nextTick(); // hidden until now, so it has no size yet
  if (s === shown.value) map?.show(s.graph, s.nodes, s.edges, s.chosen, s.route);
}, { flush: 'sync' });
watch(canvas, (el) => {
  wholeMap?.stop();
  wholeMap = el && whole.value ? createWhole(el, whole.value, (id) => open(`#/artist/${id}`)) : undefined;
});
</script>

<template>
  <div v-show="!front" class="map" :class="{ less: !group && at.page !== 'map', listed: connecting || opened }">
    <canvas v-if="at.page === 'map' && whole" ref="canvas" role="img" aria-label="Map of every act. Search above for the same acts as text."></canvas>
    <svg v-show="at.page !== 'map'" ref="svg" role="img" aria-label="Map of records, bands and people. The panel holds the same information as text."></svg>
    <div class="tools">
      <template v-if="at.page === 'map' && whole">
        <button aria-label="Zoom out" @click="wholeMap?.zoom(1 / 1.8)">−</button>
        <button aria-label="Zoom in" @click="wholeMap?.zoom(1.8)">+</button>
      </template>
      <a v-if="opened" href="#/explore">Back to the start</a>
    </div>
  </div>
</template>

<style>
.map{position:relative;overflow:hidden;flex:none;height:max(180px,42svh);background:var(--night)}
.map.less{height:max(180px,32svh)}
.map svg,.map canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}
.map canvas{background:var(--night);border-radius:inherit}
.edge{stroke:#ffb3cf;stroke-opacity:.3;stroke-width:1.2}
.few .edge{stroke-opacity:.7}
.edge.late{stroke:#ff9a6b;stroke-opacity:.95}
.edge.near{stroke-opacity:.6;stroke-width:1.5}
.edge.unsure{stroke-dasharray:5 5}
.edge.member{stroke-opacity:.8;stroke-width:3;stroke-dasharray:0 7;stroke-linecap:round}
.edge.edge.dim{stroke-opacity:.08}
.edge.edge.on{stroke-opacity:1;stroke-width:2.5}
.edge.member.on{stroke-width:4}
.edge.on[pathLength]{animation:draw .7s ease-out}
@keyframes draw{from{stroke-dasharray:0 1 0 0}to{stroke-dasharray:0 0 1 0}} /* the record is at the end of the line */
.map text{font-size:14px;font-weight:700;text-anchor:middle;paint-order:stroke;stroke:var(--night);stroke-width:4px;stroke-linejoin:round;pointer-events:none}
.edition{fill:#ff9a6b}
.node{cursor:pointer}
.node.dim{opacity:.3}
.node .lab{fill:#fff;pointer-events:auto}
.map .node .yr{fill:#1c1358;stroke:none;font:900 12px/1 var(--big)}
.tiny .yr{display:none}
.node .ring{stroke:#fff;stroke-width:3;display:none}
.node.here .ring{display:block} /* what is open, or every stop on a route */
.node .reel{transform-box:fill-box;transform-origin:center}
.node:hover .reel{animation:wind 1.2s linear infinite}
@keyframes wind{to{transform:rotate(360deg)}}
.tools{position:absolute;right:12px;bottom:12px;display:flex;gap:6px}
.tools>*{min-width:48px;min-height:48px;border:0;border-radius:5px;padding:0 16px;background:#fff;color:#1c1358;font-weight:800;display:grid;place-items:center;text-decoration:none}
.map :focus-visible{outline-color:#fff}
@media(max-width:859.9px){
.map svg{touch-action:pan-y}
.map.listed{display:none} /* the list below is the map */
.tools a{display:none}} /* Explore, in the menu, does the same */
@media(min-width:860px){.map,.map.less{height:auto;grid-area:3/1;background:none;border-radius:6px 0 0 6px}}
</style>
