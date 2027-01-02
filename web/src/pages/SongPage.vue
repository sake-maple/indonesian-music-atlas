<script setup lang="ts">
import { computed } from 'vue';
import NameLinks from '../components/NameLinks.vue';
import SongList from '../components/SongList.vue';
import type { SongDetail } from '../lib/api.ts';
import { listen, writers } from '../lib/credits.ts';
import { count, titleSize } from '../lib/words.ts';
import { byDecade } from '../map/decades.ts';
import { kept } from '../state/place.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ song: SongDetail }>();
const decades = computed(() => byDecade(props.song.acts));
/** The list with only the acts that name the writer. Back finds it the same way. */
const only = computed(() => kept.value === 'named');
const shown = computed(() =>
  decades.value
    .map((d) => ({ ...d, acts: only.value ? d.acts.filter((a) => a.named) : d.acts }))
    .filter((d) => d.acts.length),
);
const since = computed(() => props.song.acts[0]!.records[0]!.year);
const by = computed(() => writers(props.song));
const name = (decade: number | null) => (decade ? `${decade}s` : 'No year');
/** An address of its own would leave this page, so these are buttons. */
function go(decade: number | null) {
  kept.value = '';
  requestAnimationFrame(() => {
    const heading = document.getElementById(`in-${decade}`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView();
  });
}
</script>

<template>
  <article :key="song.id">
    <div class="card song">
      <section class="front">
        <b v-if="since" class="year">On record since {{ since }}</b>
        <h2 :style="{ '--size': `${titleSize(song.title)}px` }">{{ song.title }}</h2>
        <p>
          Written by
          <template v-for="(w, i) in song.writers" :key="w.id"
            >{{ i ? (song.either ? ' or ' : i === song.writers.length - 1 ? ' and ' : ', ') : ''
            }}<a v-if="w.id" :href="local(`/artist/${w.id}`)">{{ w.name }}</a
            ><template v-else>{{ w.name }}</template></template
          ><br />{{ count(song.acts.length, 'act') }} recorded it
        </p>
        <nav class="row" aria-label="Listen">
          <a v-for="s in listen('', song.title)" :key="s.name" class="go" :href="s.url" target="_blank" rel="noopener"
            >Search on {{ s.name }}</a
          >
        </nav>
      </section>
      <section class="credited picked">
        <h2>Who picked it up, and when</h2>
        <p>One dot is one act, in the decade of its oldest record with this song.</p>
        <ol class="heap">
          <li v-for="d in decades" :key="d.decade ?? 0">
            <button
              :disabled="!d.acts.length"
              :aria-label="`${name(d.decade)}, ${count(d.acts.length, 'act')}`"
              @click="go(d.decade)"
            >
              <span
                ><i
                  v-for="n in d.acts.length"
                  :key="n"
                  :class="{ named: n <= d.acts.filter((a) => a.named).length }"
                ></i
              ></span>
              <b>{{ d.decade ? `’${String(d.decade).slice(2)}` : '?' }}</b>
            </button>
          </li>
        </ol>
        <p class="small means"><i class="named"></i>A record names the writer ({{ song.named }})</p>
        <p v-if="song.named < song.acts.length" class="small means">
          <i></i>Same title, writer not named ({{ song.acts.length - song.named }})
        </p>
      </section>
    </div>
    <section class="leaf takes">
      <h2>Everyone who recorded it</h2>
      <div v-if="song.named < song.acts.length" class="tags" role="group" aria-label="Show">
        <button :aria-pressed="!only" @click="kept = ''">All {{ song.acts.length }}</button>
        <button :aria-pressed="only" @click="kept = 'named'">Writer named, {{ song.named }}</button>
      </div>
      <div v-for="d in shown" :key="d.decade ?? 0" class="decade">
        <h3 :id="`in-${d.decade}`" tabindex="-1">
          {{ name(d.decade) }} <small>{{ count(d.acts.length, 'act') }}</small>
        </h3>
        <ul>
          <li v-for="a in d.acts" :key="a.id">
            <i :class="{ named: a.named }"
              ><span class="unseen">{{ a.named ? 'Writer named' : 'Writer not named' }}</span></i
            >
            <div>
              <a class="name" :href="local(`/artist/${a.id}`)">{{ a.name }}</a>
              <template v-for="(r, i) in a.records.slice(0, 1)" :key="i">
                <p class="small">
                  <a :href="local(`/release/${r.id}`)">{{ r.title }}</a><template v-if="r.others.length"
                    >, with <NameLinks :list="r.others"
                  /></template>
                </p>
              </template>
              <details v-if="a.records.length > 1" class="small">
                <summary>{{ count(a.records.length - 1, 'more record') }}</summary>
                <p v-for="r in a.records.slice(1)" :key="r.id">
                  <a :href="local(`/release/${r.id}`)">{{ r.title }}</a>{{ r.year ? `, ${r.year}` : '' }}
                </p>
              </details>
            </div>
            <b v-if="a.records[0]!.year">{{ a.records[0]!.year }}</b>
          </li>
        </ul>
      </div>
    </section>
    <section v-if="song.more.length" class="leaf more">
      <h2>More songs by {{ by }}</h2>
      <SongList :songs="song.more" :by="false" />
    </section>
    <details class="how">
      <summary>How this list is made</summary>
      <p>
        Discogs has no list of songs, so the atlas compares titles and writers. A filled dot means that a record by this
        act names {{ by }}. An open dot means that the title is the same, but no writer is named. About one in seven of
        those may be another song.
      </p>
      <p>
        Records that name a different writer are left out. The year is that of the oldest record in the atlas, which can
        be later than the recording.
      </p>
    </details>
  </article>
</template>

<style>
.panel .song .year {
  font-size: 30px;
}

.picked > p {
  margin: 0;
}

.heap {
  list-style: none;
  display: flex;
  gap: 2px;
  margin: 16px 0 14px;
  padding: 0;
}

.credited .heap li {
  padding: 0;
  border: 0;
  flex: 1 1 0;
  max-width: 120px;
  display: flex;
}

.heap button {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
}

.heap button:disabled {
  cursor: default;
}

.heap span {
  display: flex;
  flex-wrap: wrap-reverse;
  justify-content: center;
  gap: 3px;
  padding: 0 1px 5px;
}

/* The tape that the dots stand on. */
.heap b {
  display: grid;
  place-items: center;
  height: 32px;
  background: var(--tape);
  color: var(--card);
  font: 900 19px/1 var(--big);
}

.heap li:first-child b {
  border-radius: 16px 0 0 16px;
}

.heap li:last-child b {
  border-radius: 0 16px 16px 0;
}

.heap li:only-child b {
  border-radius: 16px;
}

.heap button:enabled:hover b {
  background: var(--hot);
  color: #1c1358;
}

:is(.heap, .means, .takes) i {
  flex: none;
  display: block;
  width: 12px;
  height: 12px;
  border: 2px solid var(--tape);
  border-radius: 50%;
}

:is(.heap, .means, .takes) .named {
  background: var(--hot);
}

.picked .means {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.leaf.takes,
.leaf.more {
  display: block;
}

.tags [aria-pressed='true'] {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--card);
}

.takes h3 {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 22px 0 0;
  padding-bottom: 6px;
  border-bottom: 6px solid var(--tape);
  font: 900 44px/0.95 var(--big);
}

.takes h3 small {
  font:
    700 14px 'Sofia Sans',
    sans-serif;
  color: var(--soft);
}

.takes ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.takes li {
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) auto;
  gap: 0 10px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
  break-inside: avoid;
  overflow-wrap: break-word;
}

.takes li > i {
  width: 18px;
  height: 18px;
  margin-top: 4px;
  border-width: 3px;
}

.takes li > div > .name {
  font-size: 18px;
  font-weight: 800;
}

.takes li > b {
  font: 900 21px/1.3 var(--big);
}

.takes li p {
  margin: 0;
}

.takes summary {
  padding: 6px 0;
  color: var(--ink);
  font-weight: 700;
  cursor: pointer;
}

.takes details p {
  padding: 4px 0;
}

.how {
  max-width: 70ch;
  margin-top: 20px;
}

.how summary {
  padding: 10px 0;
  font-weight: 800;
  cursor: pointer;
}

.how p {
  margin: 0 0 8px;
}

@media (min-width: 860px) {
  .song .front {
    border-radius: 6px 0 0 6px;
  }

  .song .picked {
    display: flex;
    flex-direction: column;
    border-radius: 0 0 6px;
  }

  .heap {
    gap: 3px;
    margin-top: auto;
    padding-top: 24px;
  }

  .heap span {
    gap: 5px;
    width: 77px;
    max-width: 100%;
    margin: 0 auto;
    padding-bottom: 8px;
  }

  .heap i {
    width: 18px;
    height: 18px;
    border-width: 3px;
  }

  .heap b {
    height: 40px;
    font-size: 26px;
  }

  .decade {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 28px;
    margin-top: 22px;
  }

  .takes h3 {
    display: block;
    margin: 0;
    padding: 10px 0 0;
    border: 0;
    border-top: 6px solid var(--tape);
    font-size: 60px;
  }

  .takes h3 small {
    display: block;
    margin-top: 6px;
  }

  .takes ul {
    columns: 2;
    column-gap: 28px;
    border-top: 6px solid var(--tape);
  }
}

@media (min-width: 1180px) {
  .card.song {
    grid-template-columns: 420px minmax(0, 1fr);
    min-height: 0;
  }
}
</style>
