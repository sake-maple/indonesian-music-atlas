<script setup lang="ts">
import { computed } from 'vue';
import { linkRoles } from '../lib/credits.ts';
import { chart } from '../map/chart.ts';
import type { Graph } from '../map/graph.ts';
import { link } from '../state/address.ts';
import { words } from '../state/atlas.ts';
import NameLinks from './NameLinks.vue';

const props = defineProps<{ graph: Graph }>();
const lines = computed(() => chart(props.graph));
</script>

<template>
  <table class="chart">
    <caption class="unseen">
      {{
        words.chart
      }}
    </caption>
    <thead>
      <tr>
        <td>
          <span>{{ words.chartKey[0] }}<br />{{ words.chartKey[1] }}</span>
        </td>
        <th v-for="r in lines.records" :key="r.key" scope="col">
          <a :href="link(r)"
            ><b>{{ r.year ?? '?' }}</b
            ><span>{{ r.name }}</span></a
          >
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="({ person, cells }, j) in lines.rows" :key="person.key" :style="{ '--j': j }">
        <th scope="row">
          <a :href="link(person)">{{ person.name }}</a>
        </th>
        <td
          v-for="(c, i) in cells"
          :key="c.record.key"
          :class="{ left: c.left, right: c.right, gap: !c.credit }"
          :style="{ '--i': i }"
        >
          <template v-if="c.credit?.link">
            <i></i>
            <span class="role">{{ linkRoles(c.credit.link, 2, words) }}</span>
            <span v-if="c.credit.link.creditedAs" class="role">{{ words.as(c.credit.link.creditedAs) }}</span>
            <em v-if="c.credit.link.edition"
              ><span>{{ words.edition[0] }}</span
              >{{ c.credit.link.edition }}<span>{{ words.edition[1] }}</span></em
            >
            <em v-if="!c.credit.link.verified">{{ words.unverified }}</em>
          </template>
        </td>
      </tr>
    </tbody>
  </table>
  <details class="said">
    <summary>{{ words.said }}</summary>
    <dl class="bands">
      <div v-for="{ person, cells } in lines.rows" :key="person.key">
        <dt>{{ person.name }}</dt>
        <dd>
          <p v-for="c in cells.filter((c) => c.credit?.link)" :key="c.record.key">
            <b>{{ c.record.name }}, {{ c.record.year ?? words.noYearInside }}</b
            ><br />{{ linkRoles(c.credit!.link!, Infinity, words)
            }}<template v-if="c.credit!.link!.creditedAs">, {{ words.creditedAs(c.credit!.link!.creditedAs) }}</template
            ><template v-if="c.credit!.link!.edition"
              >, {{ words.edition.join(`${c.credit!.link!.edition}`) }}</template
            >
          </p>
        </dd>
      </div>
    </dl>
  </details>
  <p v-if="graph.edges.some((e) => e.link?.edition)" class="under">
    {{ words.orange }}
  </p>
  <template v-if="lines.bands.length">
    <h3>{{ words.bands }}</h3>
    <dl class="bands">
      <div v-for="{ band, members } in lines.bands" :key="band.key">
        <dt>
          <a :href="link(band)">{{ band.name }}</a>
        </dt>
        <dd><NameLinks :list="members" /></dd>
      </div>
    </dl>
    <p class="under">{{ words.bandsNote }}</p>
  </template>
</template>

<style>
.chart {
  border-collapse: collapse;
  width: 100%;
  table-layout: fixed;
}

.chart thead :is(td, th) {
  padding: 0 5px 10px;
  vertical-align: top;
  text-align: left;
}

.chart thead td {
  width: 150px;
  padding-left: 0;
  vertical-align: bottom;
  font-size: 14px;
  color: var(--soft);
}

.chart thead a {
  display: block;
  height: 126px;
  padding: 22px 10px 8px;
  border-radius: 0 0 5px 5px;
  overflow: hidden;
  background: var(--c);
  color: var(--t);
  font: 800 23px/0.98 var(--big);
  text-decoration: none;
  transition:
    padding 0.22s var(--spring),
    box-shadow 0.22s var(--spring);
}

.chart thead b {
  display: block;
  margin-bottom: 3px;
  font-size: 30px;
  font-weight: 900;
}

.chart tbody tr {
  transition: opacity 0.16s;
}

.chart tbody th {
  padding: 3px 0 0;
  vertical-align: top;
  text-align: left;
  font-weight: 700;
}

.chart tbody th a {
  display: block;
  padding: 4px 0;
  text-decoration: none;
}

.chart tbody th a:hover {
  text-decoration: underline;
}

.chart tbody td {
  position: relative;
  height: 52px;
  padding: 7px 5px 0 14px;
  vertical-align: top;
  font-size: 13.5px;
  line-height: 1.15;
}

.chart i {
  display: block;
  position: relative;
  z-index: 1;
  width: 20px;
  height: 20px;
  border: 3px solid var(--tape);
  border-radius: 50%;
  background: var(--hot);
  transition: scale 0.22s var(--spring);
  animation: pop 0.3s var(--spring) backwards;
  animation-delay: var(--when);
}

.chart tbody td {
  --when: calc(var(--j) * 50ms + var(--i) * 170ms + 150ms);
}

.chart td.left::before,
.chart td.right::after {
  content: '';
  position: absolute;
  top: 14px;
  height: 6px;
  background: var(--tape);
  transform-origin: left;
  animation: unroll 0.17s linear backwards;
}

.chart td.left::before {
  left: 0;
  width: 24px;
  animation-delay: calc(var(--when) - 40ms);
}

.chart td.right::after {
  left: 24px;
  right: 0;
  animation-delay: calc(var(--when) + 40ms);
}

/* Past a record without a credit, the tape is a dotted line. */
.chart td.gap.left::before {
  width: 100%;
  top: 15px;
  height: 4px;
  background: radial-gradient(circle, var(--tape) 1.8px, #0000 2.2px) 0 50%/10px 4px;
}

.chart td.gap.right::after {
  display: none;
}

.chart .role {
  display: -webkit-box;
  margin-top: 2px;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.chart em {
  display: block;
  padding-bottom: 5px;
  color: var(--hott);
  font-style: normal;
  font-weight: 800;
  line-height: 1.2;
}

.under {
  margin: 10px 0 0;
  font-size: 14px;
  color: var(--soft);
}

.sheet h3 {
  margin: 26px 0 6px;
  font: 900 28px/0.95 var(--big);
}

/* The same two columns as the chart: a name, then its line. */
.bands {
  margin: 0;
}

.bands > div {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  padding: 9px 0;
  border-top: 1px solid var(--line);
}

.bands dt {
  padding-right: 10px;
  font-weight: 700;
}

.bands dt a {
  text-decoration: none;
}

.bands dt a:hover {
  text-decoration: underline;
}

/* A wide chart says this next to every dot. */
.said {
  display: none;
}

.said summary {
  padding: 12px 0;
  font-weight: 800;
  cursor: pointer;
}

.said p {
  margin: 0 0 6px;
}

.bands dd {
  margin: 0;
  padding-left: 14px;
}

@keyframes pop {
  from {
    transform: scale(0);
  }
}

@keyframes unroll {
  from {
    transform: scaleX(0);
  }
}

@media (hover: hover) {
  /* Point at somebody to follow their tape. */
  .chart tbody:has(tr:hover) tr:not(:hover) {
    opacity: 0.3;
  }

  .chart tr:hover i {
    scale: 1.25;
  }

  .chart thead a:hover {
    padding-top: 30px;
    box-shadow: 0 7px 0 var(--c);
  }
}

/* A long title ends in dots instead of half a line. */
@media (min-width: 860px) {
  .chart thead a span {
    display: -webkit-box;
    margin-right: -8px; /* room for one long word, such as Keronchong */
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
  }
}

@media (min-width: 860px) and (max-width: 1179.9px) {
  .chart thead a {
    height: 150px;
  }
}

@media (max-width: 859.9px) {
  .chart thead td {
    width: 112px;
    padding-right: 6px;
    font-size: 13px;
  }

  .chart thead th {
    padding: 0 2px 8px;
  }

  .chart thead a {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    height: 204px;
    padding: 10px 0 6px;
    writing-mode: vertical-rl;
    font-size: 16.5px;
    line-height: 0.95;
  }

  .chart thead b {
    flex: none;
    margin: 0;
    font-size: 24px;
  }

  .chart thead a span {
    max-width: 1.95em; /* two lines, side by side */
    max-height: 150px;
    overflow: hidden;
  }

  .chart tbody th {
    padding: 0;
    font-size: 14px;
    line-height: 1.25;
    vertical-align: middle;
  }

  .chart tbody th a {
    padding: 9px 0;
  }

  .chart tbody td {
    height: 44px;
    padding: 12px 0 0;
  }

  .chart i {
    margin: 0 auto;
  }

  .said {
    display: block;
    margin-top: 8px;
    border-top: 1px solid var(--line);
  }

  .bands > div {
    grid-template-columns: 112px minmax(0, 1fr);
  }

  .chart td.left::before {
    top: 19px;
    width: 50%;
  }

  .chart td.right::after {
    top: 19px;
    left: 50%;
  }

  .chart td.gap.left::before {
    top: 20px;
    width: 100%;
  }

  .chart .role,
  .chart em span {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .chart em {
    position: absolute;
    inset: -1px 0 auto;
    padding: 0;
    text-align: center;
    font-size: 12px;
    line-height: 12px;
  }
}
</style>
