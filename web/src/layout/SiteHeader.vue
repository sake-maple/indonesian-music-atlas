<script setup lang="ts">
import SearchBox from '../components/SearchBox.vue';
import SurpriseButton from '../components/SurpriseButton.vue';
import type { Hit } from '../lib/api.ts';
import { at, connecting, connectLink, link, tagLink, telling } from '../state/address.ts';

const hitLink = (h: Hit) => (h.type === 'genre' || h.type === 'style' ? tagLink(h.type, h.name) : link(h));
</script>

<template>
  <header>
    <div class="brand">
      <h1>Indonesian Music Atlas</h1>
      <a class="by" href="/about">Made by 「ＲＩＣＫ」</a>
    </div>
    <div class="find" role="search">
      <SearchBox
        :to="hitLink"
        none="Nothing by that name in the atlas."
        aria-label="Find a band, record, person, label, studio or style"
        placeholder="Find a band, record or person"
      />
      <SurpriseButton />
    </div>
    <nav class="nav" aria-label="Main">
      <a
        href="/"
        :aria-current="
          connecting || telling || ['map', 'about', 'how-it-was-built'].includes(at.page) ? undefined : 'page'
        "
        ><span>Explore</span></a
      >
      <a :href="connectLink" :aria-current="connecting ? 'page' : undefined"><span>Connect</span></a>
      <a href="/stories" :aria-current="telling ? 'page' : undefined"><span>Stories</span></a>
      <a href="/map" :aria-current="at.page === 'map' ? 'page' : undefined"><span>Whole map</span></a>
    </nav>
  </header>
</template>

<style>
header {
  display: grid;
  gap: 10px;
  padding-top: 12px;
}

.brand {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 12px;
}

h1 {
  font-size: clamp(26px, 7.7vw, 31px);
  white-space: nowrap;
}

/* The results are as wide as the box and the button together. */
.find {
  position: relative;
  display: flex;
  gap: 8px;
}

.find .search {
  position: static;
  flex: 1;
}

.by {
  font-size: 12.5px;
  font-weight: 700;
  padding: 5px 0;
  white-space: nowrap;
}

/* The tabs stand on the card, like the ones on a cassette's inlay. */
.nav {
  display: flex;
  gap: 4px;
}

.nav a {
  position: relative;
  isolation: isolate;
  flex: 1 1 auto;
  display: grid;
  place-items: center;
  height: 46px;
  padding: 0 4px;
  font: 800 clamp(17px, 5.4vw, 21px)/1 var(--big);
  text-decoration: none;
  white-space: nowrap;
}

.nav a::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  border-radius: 5px 5px 0 0;
  background: var(--card);
  box-shadow: inset 0 0 0 var(--hot);
  transition:
    top 0.22s var(--spring),
    box-shadow 0.22s;
}

.nav span {
  transition: transform 0.22s var(--spring);
}

.nav [aria-current] {
  color: #fff;
}

.nav [aria-current]::before {
  background: var(--night);
}

.nav :focus-visible {
  outline-offset: -4px;
}

.nav [aria-current]:focus-visible {
  outline-color: #fff;
}

/* Only the tab's background and name rise. The link itself stays, so the pointer can't fall off its lower edge. */
@media (hover: hover) {
  .nav a:not([aria-current]):hover::before {
    top: -7px;
    box-shadow: inset 0 5px 0 var(--hot);
  }

  .nav a:not([aria-current]):hover span {
    transform: translateY(-2px);
  }
}

@media (min-width: 860px) {
  header {
    grid-area: 1/1/2/3;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 10px 32px;
    padding-top: 16px;
  }

  .brand {
    justify-content: flex-start;
    gap: 0 14px;
  }

  h1 {
    font-size: 44px;
  }

  .by {
    font-size: 14px;
  }

  /* As wide as the panel below. */
  .nav {
    grid-column: 1/3;
    justify-self: end;
    width: var(--side);
    gap: 6px;
  }

  .nav a {
    height: 48px;
    font-size: 25px;
  }
}

@media (min-width: 1320px) {
  /* The first column is as wide as the title. With "auto", Safari keeps the width from before the font loaded. */
  header {
    grid-template-columns: 430px minmax(0, 1fr) var(--side);
    align-items: end;
  }

  .brand {
    display: grid;
    padding-bottom: 8px;
  }

  h1 {
    font-size: 58px;
  }

  .find {
    margin-bottom: 12px;
  }

  .nav {
    grid-column: auto;
  }
}
</style>
