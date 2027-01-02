<script setup lang="ts">
// What the latest data brought, in short, for the opening page.
import type { Teaser } from '../../../src/news.ts';
import { local } from '../state/address.ts';
import { words } from '../state/atlas.ts';

const props = defineProps<{ news: Teaser }>();
const year = Number(props.news.month.slice(0, 4));
</script>

<template>
  <section class="strip wall">
    <div>
      <h2>{{ words.newThisMonth }}</h2>
      <p>
        {{ words.and([words.records(news.records), words.acts(news.acts)]) }}
        <span class="more"
          >{{ words.joined(words.month(news.month)) }}.{{
            news.recent < news.records ? ` ${words.recent(words.number(news.recent), year)}` : ''
          }}</span
        >
      </p>
    </div>
    <ul>
      <li v-for="t in news.tapes" :key="t.id">
        <a :href="local(`/release/${t.id}`)"
          ><i class="tape">{{ t.year }}</i
          >{{ t.title }}</a
        >
      </li>
    </ul>
    <a class="go" :href="local('/new')">{{ words.seeNew }}</a>
  </section>
</template>

<style>
.strip {
  --c: #1c1358;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  margin-top: 12px;
  padding: 12px 12px 12px 16px;
  border-radius: 6px;
  background: var(--hot);
  color: #1c1358;
}

.panel .strip h2 {
  margin: 0;
  font-size: 30px;
  line-height: 1;
}

.panel .strip p {
  margin: 2px 0 0;
  font-size: 15px;
}

.strip ul {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  align-items: start;
  margin: 0;
  padding: 0;
}

.strip li > a {
  display: block;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: break-word;
}

.strip .tape {
  position: relative;
  display: inline-block; /* so the link's line isn't drawn through it */
  width: 100%;
  margin-bottom: 6px;
  padding-top: 9%;
  font-size: 24px;
  line-height: 1.05;
}

.strip .go {
  background: #1c1358;
  color: #fff;
}

.strip :focus-visible {
  outline-color: #1c1358;
}

/* Five would be too small for their years. */
@media (max-width: 1099.9px) {
  .strip li:nth-child(n + 4) {
    display: none;
  }
}

/* On a phone a strip is one row, so that the decades are not far down. */
@media (max-width: 859.9px) {
  .strip :is(ul, .more) {
    display: none;
  }
}

@media (min-width: 860px) {
  .strip {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) auto;
    gap: 32px;
    margin-top: 20px;
    padding: 24px 28px;
  }

  .panel .strip h2 {
    font-size: 60px;
    line-height: 0.92;
  }

  .panel .strip p {
    margin-top: 6px;
    font-size: 17px;
  }
}

@media (min-width: 1100px) {
  .strip ul {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
</style>
