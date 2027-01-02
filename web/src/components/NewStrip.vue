<script setup lang="ts">
// What the latest data brought, in short, for the opening page.
import type { Teaser } from '../../../src/news.ts';
import { count, monthName } from '../lib/words.ts';

defineProps<{ news: Teaser }>();
</script>

<template>
  <section class="strip wall">
    <div>
      <h2>New this month</h2>
      <p>
        {{ count(news.records, 'record') }} and {{ count(news.acts, 'act') }} joined the atlas in
        {{ monthName(news.month)
        }}{{
          news.recent < news.records
            ? `. Only ${news.recent} came out in ${Number(news.month.slice(0, 4)) - 1} or ${news.month.slice(0, 4)}.`
            : '.'
        }}
      </p>
    </div>
    <ul>
      <li v-for="t in news.tapes" :key="t.id">
        <a :href="`/release/${t.id}`"
          ><i class="tape">{{ t.year }}</i
          >{{ t.title }}</a
        >
      </li>
    </ul>
    <a class="go" href="/new">See what’s new</a>
  </section>
</template>

<style>
.strip {
  --c: #1c1358;
  display: grid;
  gap: 16px;
  margin-top: 20px;
  padding: 18px 16px;
  border-radius: 6px;
  background: var(--hot);
  color: #1c1358;
}

.panel .strip h2 {
  margin: 0;
  font-size: 46px;
  line-height: 0.92;
}

.panel .strip p {
  margin: 6px 0 0;
  font-size: 17px;
}

.strip ul {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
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

@media (min-width: 860px) {
  .strip {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) auto;
    gap: 32px;
    align-items: center;
    padding: 24px 28px;
  }

  .panel .strip h2 {
    font-size: 60px;
  }

  .strip ul {
    align-items: start;
  }
}

@media (min-width: 1100px) {
  .strip ul {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

@media (max-width: 359.9px) {
  .strip .tape {
    font-size: 19px;
  }
}
</style>
