<script setup lang="ts">
// Every edition of a record on one tape, from old to new, and who is only credited from each one on.
import type { ReleaseDetail } from '../lib/api.ts';
import { linkRoles, type Edition, type Twin } from '../lib/credits.ts';
import CreditMarks from './CreditMarks.vue';
import { local } from '../state/address.ts';
import { words } from '../state/atlas.ts';

defineProps<{ release: ReleaseDetail; editions: Edition[]; doubles: Map<number, Twin> }>();
</script>

<template>
  <section class="editions">
    <template v-if="editions.some((e) => e.people.length)">
      <h2>{{ words.record.later }}</h2>
      <p>{{ words.record.laterHow }}</p>
    </template>
    <h2 v-else>{{ words.record.every }}</h2>
    <ol>
      <li v-for="(e, i) in editions" :key="e.year ?? 0" :class="{ has: e.people.length, much: e.people.length > 4 }">
        <b class="when">{{ e.year ?? words.noYear }}</b>
        <div v-for="v in e.versions" :key="v.id">
          <component
            :is="v.id === release.id ? 'span' : 'a'"
            :href="v.id === release.id ? undefined : local(`/release/${v.id}`)"
            >{{ v.formats.join(' + ') || words.record.format
            }}{{ v.country && v.country !== release.country ? `, ${v.country}` : '' }}</component
          >{{ v.id === release.id ? words.record.here : '' }}
        </div>
        <ul v-if="e.people.length">
          <li v-for="p in e.people" :key="p.id">
            <a :href="local(`/artist/${p.id}`)">{{ p.name }}</a><CreditMarks
              :unverified="!p.link.verified"
              :twin="doubles.get(p.id)"
            /><span>{{ linkRoles(p.link, Infinity, words) }}</span>
          </li>
        </ul>
        <p v-else-if="e.year && editions.length > 1">{{ i ? words.record.nobody : words.record.start }}</p>
      </li>
    </ol>
  </section>
</template>

<style>
.editions {
  margin-top: 28px;
}

.panel .editions h2 {
  margin: 0 0 6px;
}

.editions > p {
  margin: 0;
}

.editions ol,
.editions ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.editions ol {
  margin-top: 14px;
}

.editions ol > li {
  position: relative;
  padding: 0 0 24px 40px;
  font-size: 15px;
}

.editions ol > li::before {
  content: '';
  position: absolute;
  left: 9px;
  top: 12px;
  bottom: -12px;
  width: 6px;
  background: var(--tape);
}

.editions ol > li:last-child::before {
  display: none;
}

.editions ol > li::after {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  box-sizing: border-box;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 5px solid var(--tape);
  background: var(--ground);
}

.editions ol > .has::after {
  background: var(--hot);
}

/* The usual orange is too light on pink. */
.editions .unsure-tag {
  color: light-dark(#8a2600, #ff9a6b);
}

.when {
  display: block;
  font: 900 38px/1 var(--big);
  margin-bottom: 4px;
}

.editions div {
  padding: 3px 0;
  line-height: 1.3;
}

.editions li p {
  margin: 8px 0 0;
  font-weight: 700;
}

.editions ul {
  margin-top: 10px;
}

.editions ul li {
  break-inside: avoid;
  padding: 7px 0;
  border-top: 2px solid;
}

.editions ul li > a {
  font-size: 19px;
  font-weight: 800;
}

.editions ul li > span:last-child {
  display: block;
}

@media (min-width: 860px) {
  .editions ol {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  }

  .editions ol > li {
    padding: 34px 20px 24px 0;
  }

  .editions ol > li::before {
    left: 6px;
    right: -6px;
    top: 9px;
    bottom: auto;
    width: auto;
    height: 6px;
  }

  .editions ol > li::after {
    top: 0;
  }

  .editions .much {
    grid-column: span 2;
  }

  .editions .much ul {
    columns: 2;
    column-gap: 20px;
  }

  .when {
    font-size: 48px;
  }
}

/* The tape is drawn as it scrolls into view. */
@supports (animation-timeline: view()) {
  .editions ol > li::before {
    animation: down linear both;
    animation-timeline: view();
    animation-range: entry 0% entry 100%;
  }

  @media (min-width: 860px) {
    .editions ol > li::before {
      animation-name: along;
      animation-range: entry 0% entry 1200%;
    }
  }
}
</style>
