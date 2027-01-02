<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';
import { createWhole } from '../map/whole.ts';
import { local, open } from '../state/address.ts';
import { chosen, full, pointed, whole } from '../state/atlas.ts';

const canvas = useTemplateRef('canvas');
let map: ReturnType<typeof createWhole> | undefined;
watch(pointed, (id) => map?.point(id));
watch(chosen, (act) => map?.choose(act?.[0] ?? 0));
watch(canvas, (el) => {
  map?.stop();
  map =
    el && whole.value ? createWhole(el, whole.value, (id) => open(local(`/map/${id}`)), chosen.value?.[0]) : undefined;
});
const MOVES = [
  ['Move up', '↑', 0, -1],
  ['Move left', '←', -1, 0],
  ['Move down', '↓', 0, 1],
  ['Move right', '→', 1, 0],
] as const;
/** The arrow keys work after a click on the map, and on its buttons. */
function key(e: KeyboardEvent) {
  const move = MOVES.find((m) => `Arrow${m[0].slice(5)}`.toLowerCase() === e.key.toLowerCase());
  if (!move || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  map?.move(move[2], move[3]);
}
</script>

<template>
  <div v-if="!full" class="map" @keydown="key">
    <template v-if="whole">
      <canvas
        ref="canvas"
        role="img"
        tabindex="-1"
        aria-label="Map of every act. Find an act by name to read where it is and who it is linked to."
      ></canvas>
      <div class="tools" role="group" aria-label="Move and zoom the map">
        <button aria-label="Zoom out" @click="map?.zoom(1 / 1.8)">−</button>
        <button aria-label="Zoom in" @click="map?.zoom(1.8)">+</button>
        <button
          v-for="[name, sign, x, y] in MOVES"
          :key="name"
          :aria-label="name"
          :class="name.slice(5)"
          @click="map?.move(x, y)"
        >
          {{ sign }}
        </button>
      </div>
    </template>
  </div>
</template>

<style>
.map {
  position: relative;
  overflow: hidden;
  flex: none;
  height: max(300px, 42svh);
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
  display: grid;
  grid-template: 'out up in' 44px 'left down right' 44px / 44px 44px 44px;
  gap: 4px;
}

.tools > * {
  border: 0;
  border-radius: 5px;
  padding: 0;
  font-size: 19px;
  background: #fff;
  color: #1c1358;
  font-weight: 800;
  display: grid;
  place-items: center;
}

.tools > :nth-child(2) {
  grid-area: in;
}

.tools .up {
  grid-area: up;
}

.tools > :active {
  background: var(--hot);
}

.map :focus-visible {
  outline-color: #fff;
}

/* On a phone the buttons are in a row under the map, not on it. */
@media (max-width: 559.9px) {
  .map {
    height: calc(max(300px, 42svh) + 60px);
  }

  .map canvas {
    height: calc(100% - 60px);
  }

  .tools {
    left: 0;
    right: 0;
    bottom: 10px;
    justify-content: center;
    grid-template: 'out in left up down right' 44px / 44px 44px 44px 44px 44px 44px;
  }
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
