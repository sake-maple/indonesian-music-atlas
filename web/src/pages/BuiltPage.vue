<script setup lang="ts">
// For people who wonder how the site works. The numbers are from December 2026 and stay that way, so nothing here needs a monthly update.
import RouteSearch from '../components/RouteSearch.vue';
import { LINKS_READ } from '../map/rounds.ts';
import { local, routeLink } from '../state/address.ts';

const CODE = 'https://github.com/sake-maple/indonesian-music-atlas';
const ONE_IN = 530; // 19.7 million releases, 37,167 of them in the atlas
</script>

<template>
  <header class="opening">
    <h2>How it was built</h2>
    <p>
      Every month, Discogs publishes every release it knows, 63 GB of them. This is how that becomes a map of one
      country's scene, and the problems that were worth solving on the way.
    </p>
  </header>
  <section class="search-tale">
    <h2>Finding a way between two bands</h2>
    <p>
      How do you get from God Bless to White Shoes And The Couples Company? Connect searches from both ends at once, and
      the side with fewer open ends always goes next. Every dot is a record or a person that this search found.
    </p>
    <RouteSearch />
    <dl>
      <div>
        <dt>links in the atlas</dt>
        <dd>168,555</dd>
      </div>
      <div>
        <dt>read for this route</dt>
        <dd>{{ LINKS_READ.toLocaleString('en') }}</dd>
      </div>
      <div>
        <dt>for a typical route, down from 510</dt>
        <dd>65 ms</dd>
      </div>
    </dl>
    <p>
      It's plain PostgreSQL and one file of TypeScript, without a graph database.
      <a :href="`${CODE}/blob/main/src/route.ts`" target="_blank" rel="noopener">Read the code</a> or
      <a :href="routeLink(2305947, 1175876, true)">open this route</a>.
    </p>
  </section>
  <div class="problems">
    <section class="leaf">
      <h2>One release in every {{ ONE_IN }}</h2>
      <p>
        The data lists 19.7 million releases, and 37,167 of them belong here. Reading all that XML properly would be
        slow. So the importer cuts it into records as raw bytes, looks for the artists it wants, and only parses the
        matches. From disk, the import takes under 5 minutes.
      </p>
      <div class="exhibit">
        <div class="needle" role="img" :aria-label="`${ONE_IN} dots, one of them orange`">
          <i v-for="n in ONE_IN" :key="n" :class="{ hit: n === 288 }"></i>
        </div>
        <p class="small">The orange dot is what the atlas keeps out of every {{ ONE_IN }} releases.</p>
      </div>
    </section>
    <section class="leaf">
      <h2>The designer who was 47 years late</h2>
      <p>
        All versions of an album are one record on the map. So the designers of a 2024 reissue looked like part of the
        1977 session, and Connect linked musicians who never worked together. Now a late credit carries its own year,
        and routes avoid it when they can.
      </p>
      <div class="exhibit">
        <ol class="late">
          <li>
            <b class="year">1977</b><a :href="local('/release/17374660')">Badai Pasti Berlalu</a>
            <span>Chrisye sings, Fariz RM plays drums</span>
          </li>
          <li>
            <b class="year">2024</b><b>The reissue</b>
            <span>Herry Sutresna and Lody Andrian do the graphic design, Bill Skibbe remasters it</span>
          </li>
        </ol>
        <p class="small">About 2,600 links had this problem.</p>
      </div>
    </section>
    <section class="leaf">
      <h2>Who counts as Indonesian?</h2>
      <p>
        Discogs has no field for it, and the country of a release isn't enough: foreign records are pressed in
        Indonesia, and Indonesian ones abroad. A rule decides, so there's no list of thousands of acts to keep up to
        date.
      </p>
      <div class="exhibit">
        <ol class="rule">
          <li>The act's profile says it's Indonesian <b>In</b></li>
          <li>The profile says it's from somewhere else <b>Out</b></li>
          <li>It doesn't say, but at least half its releases came out in Indonesia <b>In</b></li>
        </ol>
      </div>
    </section>
    <section class="leaf">
      <h2>13,167 dots that move smoothly</h2>
      <p>
        Redrawing every line each time you move the <a :href="local('/map')">whole map</a> made it stutter in Firefox.
        Now the lines are kept as a picture that moves with the map, and they're only redrawn when it stops.
      </p>
      <div class="exhibit frames">
        <p>Before <b>231 ms a frame</b></p>
        <i></i>
        <p>After <b>24 ms a frame</b></p>
        <i class="now"></i>
      </div>
    </section>
  </div>
  <section class="leaf">
    <h2>From the data to your screen</h2>
    <ol class="flow">
      <li><b>Discogs data</b>Published every month</li>
      <li><b>Importer</b>TypeScript on Node, without a build step</li>
      <li><b>PostgreSQL</b>New data is built beside the old, then swapped</li>
      <li><b>Fastify API</b>Search, routes and records</li>
      <li><b>Vue and D3</b>The site you're looking at</li>
    </ol>
    <div class="row">
      <a class="go" :href="CODE" target="_blank" rel="noopener">See it on GitHub</a>
      <a class="go alt" :href="`${CODE}/blob/main/docs/decisions.md`" target="_blank" rel="noopener"
        >Why it's built this way</a
      >
    </div>
    <p class="small">The numbers on this page are from December 2026.</p>
  </section>
</template>

<style>
.search-tale {
  margin-top: 18px;
  padding: 18px 14px;
  border-radius: 6px;
  background: var(--night);
  color: #fff;
}

.panel .search-tale > h2 {
  margin: 0 0 12px;
  font-size: 38px;
}

.search-tale > p {
  margin: 8px 0 0;
  max-width: 62ch;
  text-wrap: pretty;
}

.search-tale :focus-visible {
  outline-color: #fff;
}

.search-tale dl {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 20px 0 14px;
  padding-top: 14px;
  border-top: 2px solid #4a3d9c;
}

.search-tale dl div {
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-end;
}

.search-tale dt {
  font-size: 14px;
  color: #c9bdf0;
}

.search-tale dd {
  margin: 0;
  font: 900 clamp(28px, 9.4vw, 38px) / 1 var(--big);
  color: #ffb3cf;
}

.problems {
  display: grid;
}

.problems .leaf {
  display: flex;
  flex-direction: column;
}

.panel .problems h2,
.panel .leaf > h2 {
  margin: 0 0 12px;
  font-size: 34px;
}

.problems .leaf > p {
  margin: 0 0 14px;
  text-wrap: pretty;
}

.exhibit {
  margin-top: auto;
  padding: 14px;
  border-radius: 5px;
  background: var(--fill);
}

.exhibit .small {
  margin: 10px 0 0;
}

.exhibit ol,
.flow {
  list-style: none;
  margin: 0;
  padding: 0;
}

.needle {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9px, 1fr));
  gap: 3px;
}

.needle i {
  aspect-ratio: 1;
  border-radius: 50%;
  background: light-dark(#c3b9ea, #5a4cb0);
}

.needle .hit {
  background: var(--hot);
  outline: 3px solid var(--hot);
  outline-offset: 1px;
}

.late li {
  position: relative;
  min-height: 42px;
  padding: 0 0 16px 78px;
}

.late li:last-child {
  padding-bottom: 0;
}

.late li:first-child::before {
  content: '';
  position: absolute;
  left: 29px;
  top: 12px;
  bottom: -12px;
  border-left: 6px solid var(--ink);
}

.late a {
  font-weight: 700;
}

.late span {
  display: block;
}

.late .year {
  position: absolute;
  left: 0;
  top: 0;
  width: 64px;
  padding: 5px 0;
  border-radius: 4px;
  text-align: center;
  background: var(--ink);
  color: var(--card);
  font: 900 21px/1 var(--big);
}

.late li:last-child .year {
  background: var(--hot);
  color: #1c1358;
}

.rule li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 5px;
  background: var(--card);
}

.rule li + li {
  margin-top: 8px;
}

.rule b {
  flex: none;
  font: 900 24px/1 var(--big);
  color: var(--hott);
}

.frames p {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin: 0 0 4px;
  font-weight: 700;
}

.frames i {
  display: block;
  height: 26px;
  margin-bottom: 12px;
  border-radius: 4px;
  background: var(--ink);
}

.frames .now {
  width: 10.4%; /* 24 of 231 */
  margin-bottom: 0;
  background: var(--hot);
}

.flow {
  display: grid;
  gap: 22px;
}

.flow li {
  position: relative;
  padding: 12px 14px;
  border-radius: 5px;
  background: var(--fill);
}

.flow li:not(:last-child)::after {
  content: '';
  position: absolute;
  left: 28px;
  top: 100%;
  height: 22px;
  border-left: 6px solid var(--ink);
}

.flow b {
  display: block;
  margin-bottom: 4px;
  font: 900 26px/1 var(--big);
}

.flow ~ .row {
  margin-top: 20px;
}

@media (min-width: 860px) {
  .search-tale {
    padding: 28px;
  }

  .panel .search-tale > h2 {
    font-size: 52px;
  }

  .search-tale dd {
    font-size: 60px;
  }

  .problems {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 20px;
  }

  .panel .problems h2,
  .panel .leaf > h2 {
    font-size: 42px;
  }

  .flow {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }

  .flow li:not(:last-child)::after {
    left: 100%;
    top: 30px;
    width: 22px;
    height: 0;
    border-left: 0;
    border-top: 6px solid var(--ink);
  }
}
</style>
