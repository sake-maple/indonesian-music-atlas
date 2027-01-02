<script setup lang="ts">
// What the latest data brought: how old it is, names that meet for the first time, new acts and every new record.
import { computed } from 'vue';
import { isRecent, type NewPair, type NewRecord } from '../../../src/news.ts';
import type { MonthNews } from '../lib/api.ts';
import { hop } from '../lib/credits.ts';
import { count, monthName } from '../lib/words.ts';
import { byDecade, perCassette } from '../map/decades.ts';
import { kept } from '../state/place.ts';
import { wide } from '../state/screen.ts';
import { local } from '../state/address.ts';

const props = defineProps<{ news: MonthNews; heading: string }>();

/** The colours of the cassettes are those of an act's page. */
const KINDS = {
  new: { name: 'By an act that is new here', look: 'main' },
  known: { name: 'By an act that was here already', look: 'credit' },
  various: { name: 'Compilations', look: 'track' },
};
type Kind = NewRecord['kind'];
/** What is chosen and unfolded, such as "new 2010 acts". Back finds it the same way. */
const chosen = computed(() => new Set(kept.value.split(' ').filter(Boolean)));
function toggle(word: string) {
  const words = new Set(chosen.value);
  if (!words.delete(word)) words.add(word);
  kept.value = [...words].join(' ');
}
const kinds = computed(() =>
  (Object.keys(KINDS) as Kind[])
    .map((kind) => ({ kind, ...KINDS[kind], records: props.news.records.filter((r) => r.kind === kind).length }))
    .filter((k) => k.records),
);
const only = computed(() => kinds.value.find((k) => chosen.value.has(k.kind)));
function pick(kind: Kind) {
  const words = [...chosen.value].filter((w) => !(w in KINDS));
  kept.value = (only.value?.kind === kind ? words : [...words, kind]).join(' ');
}

const label = (decade: number | null) => (decade ? `${decade}s` : 'No year');
const decades = (records: NewRecord[]) =>
  byDecade(records.map((record) => ({ record, records: [record] }))).map((d) => ({
    decade: d.decade,
    records: d.acts.map((a) => a.record),
  }));
const ages = computed(() =>
  decades(props.news.records).map((d) => ({
    decade: d.decade,
    records: d.records.length,
    recent: d.records.filter((r) => isRecent(r.year, props.news.month)).length,
  })),
);
const per = computed(() => perCassette(Math.max(...ages.value.map((d) => d.records))));
/** The cassettes in a heap, with the recent ones on top. */
const heap = (d: { records: number; recent: number }) => {
  const all = Math.ceil(d.records / per.value);
  const old = all - Math.ceil(d.recent / per.value);
  return Array.from({ length: all }, (_, i) => i >= old);
};
const recent = computed(() => ages.value.reduce((sum, d) => sum + d.recent, 0));
const undated = computed(() => ages.value.find((d) => !d.decade)?.records ?? 0);
const older = computed(() => props.news.records.length - recent.value - undated.value);
const thisYear = computed(() => Number(props.news.month.slice(0, 4)));

/** What shows before "Show all". Noise and goregrind can be most of a month, so they wait behind it, unless there is nothing else. */
function front<T extends { loud?: true }>(all: T[], most: number) {
  const calm = all.filter((x) => !x.loud);
  return (calm.length ? calm : all).slice(0, most);
}
/** From new to old, and the ones without a year last. */
const walls = computed(() => {
  const found = decades(props.news.records.filter((r) => !only.value || r.kind === only.value.kind));
  const dated = found.filter((d) => d.decade && d.records.length).reverse();
  return [...dated, ...found.filter((d) => !d.decade)].map(({ decade, records }) => {
    const most = wide.value ? 18 : 5;
    return {
      decade,
      total: records.length,
      records: chosen.value.has(String(decade)) ? records : front(records, most),
    };
  });
});
/** Side by side on a wide screen, in rows of this many. */
const ROW = 28;
const shelves = computed(() => {
  const all = props.news.acts,
    shown = chosen.value.has('acts') ? all : front(all, wide.value ? ROW : 10);
  if (!wide.value) return [shown];
  return Array.from({ length: Math.ceil(shown.length / ROW) }, (_, i) => shown.slice(i * ROW, (i + 1) * ROW));
});
const onShelves = computed(() => shelves.value.reduce((sum, s) => sum + s.length, 0));
const how = (p: NewPair) =>
  p.main
    ? 'Both have their name on'
    : `${p.other.name} ${hop({ artistId: p.other.id, albumId: p.record.id, main: false, track: p.track, roles: p.roles, verified: true, edition: null }, true)}`;

/** An address of its own would leave this page, so these are buttons. */
function go(id: string) {
  const heading = document.getElementById(id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView();
}
function goTo(decade: number | null) {
  if (only.value) pick(only.value.kind); // the filter may hide this decade
  requestAnimationFrame(() => go(`in-${decade}`));
}
</script>

<template>
  <article :key="news.month">
    <div class="card arrivals">
      <section class="front">
        <b class="year">{{ monthName(news.month) }}</b>
        <h2>{{ heading }}</h2>
        <p>
          <b>{{ count(news.records.length, 'record') }}</b> and <b>{{ count(news.acts.length, 'act') }}</b> joined the
          atlas.
          <template v-if="news.pairCount">
            <b>{{ count(news.pairCount, 'pair') }}</b> of names {{ news.pairCount === 1 ? 'shares' : 'share' }} a record
            for the first time.
          </template>
        </p>
        <p v-if="older > recent">Most of it isn’t brand new. Somebody has just added it to Discogs.</p>
        <div class="row">
          <button v-if="news.pairs.length" class="go" @click="go('pairs')">New connections</button>
          <button v-if="news.acts.length" class="go" @click="go('acts')">New acts</button>
          <button class="go" @click="go('records')">All records</button>
        </div>
        <p v-if="news.editions" class="aside">
          {{ count(news.editions, 'record') }} that {{ news.editions === 1 ? 'was' : 'were' }} already here got another
          edition.
        </p>
      </section>
      <section class="credited ages">
        <h2>How old the new arrivals are</h2>
        <p>
          {{
            per === 1
              ? 'One cassette is one record, in the decade it came out.'
              : `One cassette is up to ${per} records, in the decade they came out.`
          }}
        </p>
        <ol class="pile">
          <li v-for="d in ages" :key="d.decade ?? 0">
            <button
              :disabled="!d.records"
              :aria-label="`${label(d.decade)}, ${count(d.records, 'record')}`"
              @click="goTo(d.decade)"
            >
              <span
                ><i v-for="(fresh, i) in heap(d)" :key="i" class="mini" :class="{ recent: fresh }"></i
                ><em v-if="d.records">{{ d.records }}</em></span
              >
              <b>{{ d.decade ? `’${String(d.decade).slice(2)}` : '?' }}</b>
            </button>
          </li>
        </ol>
        <p v-if="recent" class="small key">
          <i class="mini recent"></i>Came out in {{ thisYear - 1 }} or {{ thisYear }} ({{ recent }})
        </p>
        <p class="small key">
          <i class="mini"></i>Older, and new here ({{ older }}){{ undated ? `, or without a year (${undated})` : '' }}
        </p>
      </section>
    </div>

    <template v-if="news.pairs.length">
      <h2 id="pairs" tabindex="-1">New connections</h2>
      <p>Names that had never shared a record in the atlas, until now.</p>
      <ul class="meets">
        <li v-for="p in news.pairs" :key="`${p.act.id}-${p.other.id}`">
          <div class="ends">
            <a :href="local(`/artist/${p.act.id}`)">{{ p.act.name }}</a>
            <a :href="local(`/artist/${p.other.id}`)">{{ p.other.name }}</a>
          </div>
          <div class="way" :class="{ none: p.between === null }" aria-hidden="true">
            Before
            <span
              ><template v-if="p.between === null">no route</template><i v-for="n in p.between ?? 0" v-else :key="n"></i
            ></span>
          </div>
          <div class="way now" aria-hidden="true">
            Now <span><i class="mini recent"></i></span>
          </div>
          <p>
            {{ how(p) }} <a class="name" :href="local(`/release/${p.record.id}`)">{{ p.record.title }}</a>{{
              p.record.year ? `, ${p.record.year}` : ''
            }}.
          </p>
          <p class="small">
            {{
              p.between === null
                ? 'Nothing linked these two before.'
                : `It used to take ${p.between === 1 ? 'one name' : `${p.between} names`} in between.`
            }}
          </p>
        </li>
      </ul>
    </template>

    <template v-if="news.acts.length">
      <h2 id="acts" tabindex="-1">New acts</h2>
      <p>{{ count(news.acts.length, 'act') }} with a first record in the atlas, and the year of that record.</p>
      <div v-for="(acts, s) in shelves" :key="s" class="rack debuts" :style="{ '--n': acts.length }">
        <ol>
          <li v-for="(a, i) in acts" :key="a.id" :style="{ '--i': i }">
            <a :href="local(`/artist/${a.id}`)" :title="a.name"
              ><b>{{ a.name }}</b
              ><span>{{ a.year ?? '?' }}</span></a
            >
          </li>
        </ol>
      </div>
      <button v-if="onShelves < news.acts.length" class="all" @click="toggle('acts')">
        Show all {{ news.acts.length }}
      </button>
    </template>

    <section class="credited wall every">
      <h2 id="records" tabindex="-1" aria-live="polite">
        {{ only ? `${only.records} of ` : '' }}{{ count(news.records.length, 'new record') }}
      </h2>
      <div v-if="kinds.length > 1" class="kinds" role="group" aria-label="Show only">
        <button
          v-for="k in kinds"
          :key="k.kind"
          :class="k.look"
          :aria-pressed="only?.kind === k.kind"
          @click="pick(k.kind)"
        >
          <i></i>{{ k.name }} <b>{{ k.records }}</b>
        </button>
      </div>
      <template v-for="d in walls" :key="d.decade ?? 0">
        <h3 :id="`in-${d.decade}`" tabindex="-1">{{ label(d.decade) }}</h3>
        <ol>
          <li v-for="(r, i) in d.records" :key="r.id" :class="KINDS[r.kind].look" :style="{ '--i': Math.min(i, 24) }">
            <a :href="local(`/release/${r.id}`)"
              ><i class="tape">{{ r.year ?? '?' }}</i
              >{{ r.title }}</a
            >
            <span class="small" :title="r.by">{{ r.by }}</span>
          </li>
        </ol>
        <button v-if="d.records.length < d.total" class="all" @click="toggle(String(d.decade))">
          Show all {{ d.total }}
        </button>
      </template>
    </section>

    <template v-if="news.months.length > 1">
      <h2>Other months</h2>
      <nav class="tags" aria-label="Months">
        <a
          v-for="(m, i) in news.months"
          :key="m"
          :href="local(i ? `/new/${m}` : '/new')"
          :aria-current="m === news.month ? 'page' : undefined"
          >{{ monthName(m) }}</a
        >
      </nav>
    </template>
    <details class="how">
      <summary>How this list is made</summary>
      <p>
        Once a month the atlas reads all of Discogs again and compares it with the data before. A record is new here
        when it wasn’t there last time. Usually somebody has just added it to Discogs. That says nothing about when it
        came out.
      </p>
      <p>
        Noise, goregrind and grindcore are often most of a month, because those scenes put everything on Discogs. So
        that they don’t hide the rest, they only show under “Show all”. Every count includes them.
      </p>
      <p>
        Connections leave out compilations and later editions, because people on those often didn’t work together. They
        do include songwriters, also when somebody else recorded their song. “Before” is the shortest way between two
        names in the earlier data, through records and bands.
      </p>
    </details>
  </article>
</template>

<style>
.panel .arrivals .front h2 {
  font-size: 60px;
}

.arrivals .aside {
  margin: 20px 0 0;
  padding-top: 14px;
  border-top: 2px solid #ffffff55;
  font-size: 16px;
}

.ages {
  display: flex;
  flex-direction: column;
}

.ages > p {
  margin: 0;
}

/* Cassettes in heaps, on a tape with the decades. */
.pile {
  list-style: none;
  display: flex;
  gap: 2px;
  margin: auto 0 14px;
  padding: 22px 0 0;
}

.credited .pile li {
  flex: 1 1 0;
  display: flex;
  max-width: 140px;
  padding: 0;
  border: 0;
}

.pile button {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
}

.pile button:disabled {
  cursor: default;
}

.pile span {
  display: flex;
  flex-wrap: wrap-reverse;
  justify-content: center;
  gap: 3px;
  padding-bottom: 6px;
}

.pile em {
  width: 100%;
  font: 800 17px/1.2 var(--big);
}

.pile b {
  display: grid;
  place-items: center;
  height: 32px;
  background: var(--tape);
  color: var(--card);
  font: 900 19px/1 var(--big);
}

.pile li:first-child b {
  border-radius: 16px 0 0 16px;
}

.pile li:last-child b {
  border-radius: 0 16px 16px 0;
}

.pile li:only-child b {
  border-radius: 16px;
}

.pile button:enabled:hover b {
  background: var(--hot);
  color: #1c1358;
}

/* No arcs here, so nothing to hold on to. */
.rack.debuts li:not(.alone) a::after {
  content: none;
}

/* A cassette too small for a label: two hubs. */
.mini {
  --hub: var(--card);
  --dot: 1.5px;
  flex: none;
  display: block;
  width: 15px;
  height: 10px;
  border-radius: 2px;
  background:
    radial-gradient(circle at 30% 50%, var(--hub) var(--dot), #0000 calc(var(--dot) + 0.5px)),
    radial-gradient(circle at 70% 50%, var(--hub) var(--dot), #0000 calc(var(--dot) + 0.5px)), var(--tape);
}

.mini.recent {
  --hub: #1c1358;
  background-color: var(--hot);
}

.ages .key {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 3px;
}

/* Two names, the way between them before, and the tape between them now. */
.meets {
  list-style: none;
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
}

.meets li {
  padding: 16px;
  border-radius: 6px;
  background: var(--card);
}

.meets p {
  margin: 12px 0 0;
}

.meets .small {
  margin-top: 4px;
}

.ends {
  display: flex;
  flex-wrap: wrap; /* two long names go below each other */
  justify-content: space-between;
  gap: 2px 20px;
  font: 900 27px/1 var(--big);
}

.ends a {
  text-decoration-thickness: 2px;
  overflow-wrap: break-word;
}

.ends a + a {
  margin-left: auto;
  text-align: right;
}

.way {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  align-items: center;
  margin-top: 12px;
  color: var(--soft);
  font-size: 14px;
  font-weight: 700;
}

.way span {
  position: relative;
  display: flex;
  justify-content: space-evenly;
  align-items: center;
  height: 22px;
}

.way span::before {
  content: '';
  position: absolute;
  inset: 10px 0 auto;
  border-top: 3px dotted;
}

.way.none span::before {
  mask: linear-gradient(90deg, #000 28%, #0000 0 72%, #000 0);
}

.way i {
  position: relative;
  width: 13px;
  height: 13px;
  border: 2.5px solid;
  border-radius: 50%;
  background: var(--card);
}

.way.now {
  margin-top: 2px;
  color: var(--ink);
}

.way.now span::before {
  inset: 7px 0 auto;
  border-top: 8px solid var(--tape);
  border-radius: 4px;
}

.way .mini {
  --dot: 3px;
  width: 33px;
  height: 22px;
  border: 0;
  border-radius: 4px;
  background:
    radial-gradient(circle at 30% 50%, var(--hub) var(--dot), #0000 calc(var(--dot) + 0.5px)),
    radial-gradient(circle at 70% 50%, var(--hub) var(--dot), #0000 calc(var(--dot) + 0.5px)), var(--hot);
}

.all {
  min-height: 44px;
  margin-top: 12px;
  padding: 0 16px;
  border: 2px solid;
  border-radius: 5px;
  background: none;
  font-weight: 700;
}

.all:hover {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--card);
}

.credited.every {
  margin-top: 28px;
  border-radius: 6px;
  animation: none;
}

.panel .every > h2 {
  font-size: 38px;
}

.every .small {
  overflow-wrap: anywhere;
}

@media (max-width: 359.9px) {
  .pile span {
    gap: 2px;
  }

  .pile .mini {
    width: 13px;
  }
}

@media (min-width: 700px) {
  .meets {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 860px) {
  .pile span {
    gap: 4px;
    width: 92px;
    max-width: 100%;
    margin: 0 auto;
  }

  .pile em {
    font-size: 22px;
  }

  .pile b {
    height: 40px;
    font-size: 26px;
  }

  .ages .mini {
    width: 19px;
    height: 13px;
  }
}

@media (min-width: 1180px) {
  .card.arrivals {
    grid-template-columns: 420px minmax(0, 1fr);
    min-height: 0;
  }

  .panel .arrivals .front h2 {
    font-size: 84px;
  }

  .meets {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
