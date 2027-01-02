<script setup lang="ts">
// The same page in the other language. It looks like a cassette that slides from one side of its tray to the other.
import { translate } from '../lib/language.ts';
import { at } from '../state/address.ts';
import { frame } from '../state/atlas.ts';

const LANGUAGES = [
  { lang: 'en', short: 'EN', name: 'English', full: 'English' },
  { lang: 'id', short: 'ID', name: 'Indonesia', full: 'Bahasa Indonesia (ID)' },
] as const;
</script>

<template>
  <nav class="languages" :class="frame.lang" :aria-label="frame.language">
    <a
      v-for="l in LANGUAGES"
      :key="l.lang"
      :href="translate(at.path, l.lang)"
      :hreflang="l.lang"
      :lang="l.lang"
      :aria-label="l.full"
      :aria-current="l.lang === frame.lang ? 'true' : undefined"
      ><i></i><span class="short">{{ l.short }}</span
      ><span class="long">{{ l.name }}</span></a
    >
  </nav>
</template>

<style>
.languages {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 3px;
  border-radius: 7px;
  background: light-dark(#1c1358, #3b2f8c);
  color: #fff;
}

/* The cassette. */
.languages::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 3px 50% 3px 3px;
  border-radius: 5px;
  background: var(--hot);
  transition: transform 0.32s var(--spring);
}

.languages.id::before {
  transform: translateX(100%);
}

.languages a {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 38px;
  padding: 0 9px;
  border-radius: 5px;
  font: 800 19px/1 var(--big);
  text-decoration: none;
  white-space: nowrap;
  transition: color 0.2s;
}

.languages [aria-current] {
  color: #1c1358;
}

/* Its reel. The other language has an empty place for it, so that nothing moves but the cassette. */
.languages i {
  flex: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid #ffffff8c;
  transition: rotate 0.5s ease-out;
}

.languages [aria-current] i {
  border: 1.5px solid #1c1358;
  background: repeating-conic-gradient(#fff 0 30deg, #1c1358 0 60deg);
  rotate: 360deg;
}

.languages .long {
  display: none;
}

.languages a:focus-visible {
  outline-offset: 4px;
}

/* The title needs the room. */
@media (max-width: 359.9px) {
  .languages i {
    display: none;
  }
}

@media (hover: hover) {
  .languages a:not([aria-current]):hover {
    background: #ffffff2e;
  }
}

@media (min-width: 860px) {
  .languages a {
    height: 24px;
    font-size: 18px;
  }
}

@media (min-width: 1320px) {
  .languages a {
    height: 26px;
  }

  .languages .short {
    display: none;
  }

  .languages .long {
    display: inline;
  }
}
</style>
