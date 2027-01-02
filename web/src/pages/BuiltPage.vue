<script setup lang="ts">
// For people who wonder how the site works. The numbers are from December 2026 and stay that way, so nothing here needs a monthly update.
import RouteSearch from '../components/RouteSearch.vue';
import { LINKS_READ } from '../map/rounds.ts';
import { local, routeLink } from '../state/address.ts';
import { words } from '../state/atlas.ts';

const CODE = 'https://github.com/sake-maple/indonesian-music-atlas';
const ONE_IN = 530; // 19.7 million releases, 37,167 of them in the atlas
</script>

<template>
  <header class="opening">
    <h2>{{ words.built }}</h2>
    <p>
      {{ words.builtPage.intro }}
    </p>
  </header>
  <section class="search-tale">
    <h2>{{ words.builtPage.way }}</h2>
    <p>
      {{ words.builtPage.wayHow }}
    </p>
    <RouteSearch />
    <dl>
      <div>
        <dt>{{ words.builtPage.links }}</dt>
        <dd>{{ words.number(168555) }}</dd>
      </div>
      <div>
        <dt>{{ words.builtPage.read }}</dt>
        <dd>{{ words.number(LINKS_READ) }}</dd>
      </div>
      <div>
        <dt>{{ words.builtPage.typical }}</dt>
        <dd>65 ms</dd>
      </div>
    </dl>
    <p>
      {{ words.builtPage.plain[0]
      }}<a :href="`${CODE}/blob/main/src/route.ts`" target="_blank" rel="noopener">{{ words.builtPage.plain[1] }}</a
      >{{ words.builtPage.plain[2] }}<a :href="routeLink(2305947, 1175876, true)">{{ words.builtPage.plain[3] }}</a
      >.
    </p>
  </section>
  <div class="problems">
    <section class="leaf">
      <h2>{{ words.builtPage.oneIn(ONE_IN) }}</h2>
      <p>
        {{ words.builtPage.oneInHow }}
      </p>
      <div class="exhibit">
        <div class="needle" role="img" :aria-label="words.builtPage.dots(ONE_IN)">
          <i v-for="n in ONE_IN" :key="n" :class="{ hit: n === 288 }"></i>
        </div>
        <p class="small">{{ words.builtPage.orange(ONE_IN) }}</p>
      </div>
    </section>
    <section class="leaf">
      <h2>{{ words.builtPage.late }}</h2>
      <p>
        {{ words.builtPage.lateHow }}
      </p>
      <div class="exhibit">
        <ol class="late">
          <li>
            <b class="year">1977</b><a :href="local('/release/17374660')">Badai Pasti Berlalu</a>
            <span>{{ words.builtPage.in1977 }}</span>
          </li>
          <li>
            <b class="year">2024</b><b>{{ words.builtPage.reissue }}</b>
            <span>{{ words.builtPage.in2024 }}</span>
          </li>
        </ol>
        <p class="small">{{ words.builtPage.lateMany }}</p>
      </div>
    </section>
    <section class="leaf">
      <h2>{{ words.builtPage.who }}</h2>
      <p>
        {{ words.builtPage.whoHow }}
      </p>
      <div class="exhibit">
        <ol class="rule">
          <li v-for="[when, then] in words.builtPage.rules" :key="when">
            {{ when }} <b>{{ then }}</b>
          </li>
        </ol>
      </div>
    </section>
    <section class="leaf">
      <h2>{{ words.builtPage.smooth }}</h2>
      <p>
        {{ words.builtPage.smoothHow[0] }}<a :href="local('/map')">{{ words.builtPage.smoothHow[1] }}</a
        >{{ words.builtPage.smoothHow[2] }}
      </p>
      <div class="exhibit frames">
        <p>
          {{ words.builtPage.before[0] }} <b>{{ words.builtPage.before[1] }}</b>
        </p>
        <i></i>
        <p>
          {{ words.builtPage.after[0] }} <b>{{ words.builtPage.after[1] }}</b>
        </p>
        <i class="now"></i>
      </div>
    </section>
  </div>
  <section class="leaf">
    <h2>{{ words.builtPage.flow }}</h2>
    <ol class="flow">
      <li v-for="[part, does] in words.builtPage.flowSteps" :key="part">
        <b>{{ part }}</b>{{ does }}
      </li>
    </ol>
    <div class="row">
      <a class="go" :href="CODE" target="_blank" rel="noopener">{{ words.builtPage.github }}</a>
      <a class="go alt" :href="`${CODE}/blob/main/docs/decisions.md`" target="_blank" rel="noopener">{{
        words.builtPage.why
      }}</a>
    </div>
    <p class="small">{{ words.builtPage.numbers }}</p>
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
