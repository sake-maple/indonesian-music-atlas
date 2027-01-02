<script setup lang="ts">
import { frame } from '../state/atlas.ts';
import { choosing, surprise } from '../state/surprise.ts';
</script>

<template>
  <button class="surprise" :class="{ choosing }" :title="frame.surpriseMore" @click="surprise">
    <i></i><span>{{ frame.surprise }}</span>
  </button>
</template>

<style>
.surprise {
  flex: none;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 48px;
  padding: 0 12px 0 10px;
  border: 0;
  border-radius: 5px;
  background: var(--hot);
  color: #1c1358;
  font: 800 20px/1 var(--big);
  white-space: nowrap;
}

/* A reel, which turns while it chooses. */
.surprise i {
  flex: none;
  width: 20px;
  height: 20px;
  border: 2px solid #1c1358;
  border-radius: 50%;
  background: repeating-conic-gradient(#fff 0 30deg, #1c1358 0 60deg);
}

.surprise:is(.choosing, :focus-visible) i {
  animation: wind 1.2s linear infinite;
}

@media (hover: hover) {
  .surprise:hover i {
    animation: wind 1.2s linear infinite;
  }
}

/* The search box needs the room. */
@media (max-width: 479.9px) {
  .surprise i {
    display: none;
  }

  .surprise {
    padding: 0 10px;
    font-size: 18px;
  }
}

/* Only the reel, or the words in the search box would be cut off. */
@media (max-width: 359.9px), (min-width: 860px) and (max-width: 979.9px) {
  .surprise i {
    display: block;
  }

  .surprise span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
}
</style>
