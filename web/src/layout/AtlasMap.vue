<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue';
import { createMap } from '../map/map.ts';
import { createWhole } from '../map/whole.ts';
import { at, connecting, home, link, open } from '../state/address.ts';
import { group, opened, shown, whole } from '../state/atlas.ts';

const svg = useTemplateRef('svg'), canvas = useTemplateRef('canvas');
let map: ReturnType<typeof createMap> | undefined, wholeMap: ReturnType<typeof createWhole> | undefined;
onMounted(() => { map = createMap(svg.value!, (n) => open(link(n))); });
// At once, while the map still has its old size: on a small screen it is about to be hidden.
watch(shown, (s) => { if (s) map?.show(s.graph, s.nodes, s.edges, s.chosen, s.route); }, { flush: 'sync' });
watch(canvas, (el) => {
  wholeMap?.stop();
  wholeMap = el && whole.value ? createWhole(el, whole.value, (id) => open(`#/artist/${id}`)) : undefined;
});
</script>

<template>
  <div class="map" :class="{ less: !home && !group && at.page !== 'map', listed: connecting || opened }">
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
