<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';
import { createWhole } from '../map/whole.ts';
import { open } from '../state/address.ts';
import { full, pointed, whole } from '../state/atlas.ts';

const canvas = useTemplateRef('canvas');
let map: ReturnType<typeof createWhole> | undefined;
watch(pointed, (id) => map?.point(id));
watch(canvas, (el) => {
  map?.stop();
  map = el && whole.value ? createWhole(el, whole.value, (id) => open(`#/artist/${id}`)) : undefined;
});
</script>

<template>
  <div v-if="!full" class="map">
    <template v-if="whole">
      <canvas ref="canvas" role="img" aria-label="Map of every act. Search above for the same acts as text."></canvas>
      <div class="tools">
        <button aria-label="Zoom out" @click="map?.zoom(1 / 1.8)">−</button>
        <button aria-label="Zoom in" @click="map?.zoom(1.8)">+</button>
      </div>
    </template>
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

.map canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  background: var(--night);
  border-radius: inherit;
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

@media (min-width: 860px) {
  .map {
    height: auto;
    grid-area: 3/1;
    background: none;
    border-radius: 6px 0 0 6px;
  }
}
</style>
