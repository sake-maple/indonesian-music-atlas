<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { buildGraph, get, listen, phrase, roles, songs, type ArtistDetail, type Credit, type Graph, type Group, type Hit, type MapData, type Pairs, type ReleaseDetail, type Route, type Start, type Step } from './graph.ts';
import { createMap } from './map.ts';
import Names from './Names.vue';
import { keys, parts, stories } from './stories.ts';
import { createWhole } from './whole.ts';
import type { Whole } from '../../src/whole.ts';

// The address holds the page's state, so links can be shared and the back button works.
//   #/explore (the opening page)   #/route/<from>/<to>[/all]   #/artist/<id>   #/release/<id>   #/map
//   #/era/<decade or unknown>   #/genre/<name>   #/style/<name>   #/label/<id>   #/duplicates   #/about   #/stories   #/story/<slug>
const START = '#/route/2305947/1175876'; // God Bless to White Shoes And The Couples Company
const opener = stories[0]!; // on the map until something is opened
const parse = () => {
  const [, page = '', a, b, all] = (location.hash || '#/explore').split('/');
  let name = a ?? '';
  try { name = decodeURIComponent(name); } catch { /* a broken link: no group has this name */ }
  return { page, name, id: Number(a), to: Number(b), all: all === 'all' };
};
const PAGES = ['', 'explore', 'route', 'artist', 'release', 'map', 'era', 'genre', 'style', 'label', 'duplicates', 'about', 'stories', 'story'];
const at = ref(parse());
addEventListener('hashchange', () => { at.value = parse(); });

const start = shallowRef<Start>(); // the opening page, with the decades and genres other pages also show
const graph = shallowRef<Graph>(); // only the part of the atlas on the map now
const failed = ref('');
const svg = useTemplateRef('svg');
const canvas = useTemplateRef('canvas');
const panel = useTemplateRef('panel');
const finder = useTemplateRef('finder');
const wide = ref(false); // the panel sits beside the map, not under it
const roomy = matchMedia('(min-width:860px)');
const measure = () => { wide.value = roomy.matches; };
measure();
roomy.addEventListener('change', measure);
const whole = shallowRef<Whole>();
let wholeMap: ReturnType<typeof createWhole> | undefined;
let map: ReturnType<typeof createMap> | undefined;

const connecting = computed(() => at.value.page === 'route');
const from = ref(0), to = ref(0), skip = ref(true); // the last route, kept while exploring
const routeLink = (a: number, b: number, skipping = skip.value) => `#/route/${a}/${b}${skipping ? '' : '/all'}`;
const setRoute = (a: number, b: number, skipping = skip.value) => { location.hash = routeLink(a, b, skipping); };
const names = reactive(new Map([[2305947, 'God Bless'], [1175876, 'White Shoes And The Couples Company']])); // for the two ends of a route
const searching = ref(false);
const link = (n: { type: string; id: number }) => `#/${n.type === 'record' || n.type === 'release' ? 'release' : n.type === 'label' ? 'label' : 'artist'}/${n.id}`;
const tagLink = (kind: 'genre' | 'style', name: string) => `#/${kind}/${encodeURIComponent(name)}`;

const steps = shallowRef<Step[]>();
const artist = shallowRef<ArtistDetail>();
const release = shallowRef<ReleaseDetail>();
const pairs = shallowRef<Pairs>(); // the possible duplicates read so far
const chosenGroup = shallowRef<Group>(); // the decade, genre, style or label being looked at
const opened = computed(() => !!artist.value || !!release.value); // the map shows it and everything next to it
const problem = ref('');
const story = computed(() => (at.value.page === 'story' ? stories.find((s) => s.slug === at.value.name) : undefined));
const home = computed(() => ['', 'explore'].includes(at.value.page));
const telling = computed(() => ['stories', 'story'].includes(at.value.page));
const onStoryMap = (p: { type: string; id: number }) => !!graph.value && (p.type === 'release' ? graph.value.albumOf.has(p.id) : graph.value.byKey.has(`a${p.id}`));

let opening: Promise<MapData> | undefined;
const openingMap = () => (opening ??= get<MapData>(`/map?only=${keys(opener)}`).catch((e) => { opening = undefined; throw e; }));

const pairName = ref(''), pairProblem = ref('');
const getPairs = (skip = 0) => get<Pairs>(`/duplicates?q=${encodeURIComponent(pairName.value.trim())}&skip=${skip}`);
/** Reads the list again for the name typed, or adds the next part to it. */
async function readPairs(before?: Pairs) {
  const name = pairName.value;
  let next = before, error = '';
  try {
    const part = await getPairs(before?.pairs.length);
    next = { total: part.total, pairs: [...(before?.pairs ?? []), ...part.pairs] };
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  // Leave it if something newer is there: another name, another page, or the same part from a double click.
  if (name !== pairName.value || !pairs.value || (before && before !== pairs.value)) return;
  pairProblem.value = error;
  if (next) pairs.value = next;
}
let pairTimer = 0;
watch(pairName, () => { clearTimeout(pairTimer); pairTimer = window.setTimeout(readPairs, 150); });

const title = () => {
  const { page } = at.value, ends = steps.value?.length ? `${steps.value[0]!.name} to ${steps.value.at(-1)!.name}` : 'Connect';
  const fixed: Record<string, string> = { route: ends, map: 'Whole map', duplicates: 'Possible duplicates', about: 'About', stories: 'Stories' };
  return artist.value?.name ?? release.value?.title ?? chosenGroup.value?.name ?? story.value?.title ?? fixed[page];
};

/** A hundred acts are too many for a phone, so it gets the 30 with the most records. */
function biggest({ acts, map }: Group): MapData {
  if (wide.value || acts.length <= 30) return map;
  const keep = new Set(acts.slice(0, 30).map((a) => a.id));
  return { ...map, artists: map.artists.filter((a) => keep.has(a.id)), members: map.members.filter((m) => keep.has(m.bandId) && keep.has(m.memberId)), links: map.links.filter((l) => keep.has(l.artistId)), near: map.near?.filter(([a, b]) => keep.has(a) && keep.has(b)) };
}

let latest = 0, before = ''; // the page that was open
async function load() {
  const mine = ++latest, { page, name, id, to: end, all } = at.value;
  if (page === 'route') { from.value = id || 0; to.value = end || 0; skip.value = !all; }
  searching.value = page === 'route' && !!id && !!end && id !== end;
  const near = () => get<MapData>(`/map?open=${page === 'artist' ? 'a' : 'r'}${id}`);
  let next: { steps?: Step[]; artist?: ArtistDetail; release?: ReleaseDetail; pairs?: Pairs; group?: Group; map?: MapData } = {}, error = '';
  const first = Promise.all([start.value ?? get<Start>('/start'), openingMap()]);
  first.catch(() => {}); // handled below, after the page's own data
  try {
    if (!PAGES.includes(page)) throw new Error('That is not in the atlas.');
    if (page === 'route' && id && end) {
      const route = await get<Route>(`/route?from=${id}&to=${end}&skipCompilations=${!all}`);
      next = route;
      names.set(id, route.from.name).set(end, route.to.name);
    }
    if (page === 'artist') { const [artist, map] = await Promise.all([get<ArtistDetail>(`/artists/${id}`), near()]); next = { artist, map }; names.set(artist.id, artist.name); }
    if (page === 'release') { const [release, map] = await Promise.all([get<ReleaseDetail>(`/releases/${id}`), near()]); next = { release, map }; }
    if (page === 'duplicates') next = { pairs: await getPairs() };
    if (page === 'story') { if (!story.value) throw new Error('That is not in the atlas.'); next = { map: await get<MapData>(`/map?only=${keys(story.value)}`) }; }
    if (page === 'map') whole.value ??= await get<Whole>('/whole');
    if (['era', 'genre', 'style', 'label'].includes(page)) { const group = await get<Group>(`/group?kind=${page}&name=${encodeURIComponent(name)}&id=${id || 0}`); next = { group, map: biggest(group) }; }
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  let openingData: MapData;
  try { [start.value, openingData] = await first; failed.value = ''; } catch (e) { failed.value = e instanceof Error ? e.message : String(e); return; }
  if (mine !== latest) return; // a newer click has already replaced this one
  graph.value = buildGraph(next.map ?? openingData);
  steps.value = next.steps; artist.value = next.artist; release.value = next.release; pairs.value = next.pairs; chosenGroup.value = next.group; problem.value = error; searching.value = false;
  // The dot's own key can differ from the address: a merged profile, or another version of the album.
  const chosen = next.artist ? `a${next.artist.id}` : next.release ? key({ type: 'release', id: next.release.id }) : '';
  highlight(chosen);
  document.title = [title(), 'Indonesian Music Atlas'].filter(Boolean).join(' · ');
  // Changing a route keeps your place, because the boxes are still there. A new page starts at the top.
  if (page !== 'route' || before !== page) { panel.value?.scrollTo(0, 0); scrollTo(0, 0); }
  // The link that was clicked is often gone now. Go on from the new heading, not from the start of the document.
  const arriving = !before;
  before = page || 'explore';
  await nextTick();
  if (arriving || document.activeElement !== document.body) return;
  const heading = ['', 'explore', 'map', 'stories'].includes(page) ? null : panel.value?.querySelector('h2');
  if (heading) heading.tabIndex = -1;
  (heading ?? panel.value)?.focus({ preventScroll: true });
}
watch(at, load);
watch(canvas, (el) => {
  wholeMap?.stop();
  wholeMap = el && whole.value ? createWhole(el, whole.value, (id) => { location.hash = `#/artist/${id}`; }) : undefined;
});

const key = (s: { type: string; id: number }) => (s.type === 'release' ? `r${graph.value!.albumOf.get(s.id)}` : `a${s.id}`);
const between = (a: string, b: string) => graph.value!.edgeByKey.get(`${a}-${b}`) ?? graph.value!.edgeByKey.get(`${b}-${a}`);
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const most = computed(() => Math.max(...(start.value?.decades ?? []).map((d) => d.records)));

function highlight(chosen: string) {
  const g = graph.value!, nodes = new Set((steps.value ?? []).map(key)), edges = new Set(sentences.value.map((e) => e.key));
  if (chosen) nodes.add(chosen);
  for (const e of g.byKey.get(chosen)?.links ?? []) { nodes.add(e.artist.key); nodes.add(e.to.key); edges.add(e.key); }
  map?.show(g, nodes, edges, chosen, (steps.value ?? []).map(key));
}

/** One sentence per link: an artist on a record, or a member of a band. A main artist who links two guests is there and back on the same link, which needs saying once. */
const sentences = computed(() => {
  const list = steps.value ?? [];
  return graph.value ? list.slice(1).flatMap((s, i) => between(key(list[i]!), key(s)) ?? []).filter((e, i, all) => e !== all[i - 1]) : [];
});

const people = computed(() => {
  const grouped = new Map<string, Credit[]>();
  for (const c of release.value?.credits ?? []) {
    if (c.kind === 'main' && !c.artistId) continue; // "Various"
    const key = String(c.artistId ?? c.name);
    grouped.set(key, [...(grouped.get(key) ?? []), c]);
  }
  return [...grouped.values()];
});
const songList = computed(() => (release.value ? songs({ songs: release.value.songs ?? [], credits: release.value.credits }) : [])); // an answer cached before the update has no songs
const songCount = computed(() => songList.value.filter((s) => !s.heading).length);
const songsTitle = useTemplateRef('songs-title');
const toSongs = () => { songsTitle.value?.focus({ preventScroll: true }); songsTitle.value?.scrollIntoView(); };
const songColumns = computed(() => ([['Sings', 'sings'], ['Writes', 'writes']] as const).filter(([, list]) => songList.value.some((s) => s[list].length)));
/** On the map because of another version of this record. */
const elsewhere = computed(() => {
  const here = new Set(release.value?.credits.map((c) => c.artistId));
  return release.value ? (graph.value?.byKey.get(key({ type: 'release', id: release.value.id }))?.links ?? []).filter((e) => e.link && !here.has(e.artist.id)) : [];
});
/** Versions of one album become one entry. */
const works = computed(() => {
  const grouped = new Map<number, { id: number; title: string; year: number | null; credits: Credit[] }>();
  for (const r of artist.value?.releases ?? []) {
    const id = r.albumId;
    const known = grouped.get(id);
    grouped.set(id, { id, title: graph.value?.byKey.get(`r${id}`)?.name ?? r.title, year: known?.year ?? r.year, credits: [...(known?.credits ?? []), ...r.credits] });
  }
  return [...grouped.values()];
});
const onMap = computed(() => works.value.filter((w) => graph.value?.byKey.has(`r${w.id}`)).length);
/** Nothing for people who are only credited, such as designers: nobody can listen to them. */
const listening = computed(() => {
  if (release.value) return listen(release.value.credits.find((c) => c.kind === 'main' && c.artistId)?.name ?? '', release.value.title);
  return artist.value?.releases.some((r) => r.credits.some((c) => c.kind !== 'credit')) ? listen(artist.value.name) : [];
});
const lateCredits = computed(() => !!release.value && !!graph.value?.byKey.get(key({ type: 'release', id: release.value.id }))?.links.some((e) => e.link?.edition));
/** Set when only a later edition of a record credits this artist. */
const editionOf = (album: number) => (artist.value && between(`a${artist.value.id}`, `r${album}`)?.link?.edition) || 0;
/** The year on the map, so a reissue credit doesn't make a record look new. */
const yearOf = (w: { id: number; year: number | null }) => graph.value?.byKey.get(`r${w.id}`)?.year ?? w.year;
const unsure = (credits: Credit[]) => credits.every((c) => !c.verified);

const q = ref('');
const found = shallowRef<Hit[]>();
const picking = ref<'from' | 'to' | ''>(''); // the end of the route being typed
const searchFailed = ref(false);
let timer = 0;
async function search(text = q.value) {
  try {
    const { results } = await get<{ results: Hit[] }>(`/search?q=${encodeURIComponent(text)}&artistsOnly=${!!picking.value}`);
    if (q.value === text) { found.value = results; searchFailed.value = false; }
  } catch { if (q.value === text) { found.value = []; searchFailed.value = true; } }
}
watch(q, (text) => {
  clearTimeout(timer);
  if (!text.trim()) { found.value = undefined; return; }
  timer = window.setTimeout(search, 150);
});
const clear = () => { q.value = ''; picking.value = ''; };
watch(at, clear); // a result was opened
/** The results lie over the page, so going on with the page closes them. */
const leave = (ev: Event) => { if (found.value && !picking.value && !finder.value?.contains(ev.target as Element)) clear(); };
addEventListener('pointerdown', leave);
addEventListener('focusin', leave);
const hitLink = (h: Hit) => (h.type === 'genre' || h.type === 'style' ? tagLink(h.type, h.name) : link(h));
const ends = computed(() => ({ from: from.value, to: to.value }));
const endName = (side: 'from' | 'to') => names.get(ends.value[side]) ?? '';
const pickLink = (id: number) => (picking.value === 'from' ? routeLink(id, to.value) : routeLink(from.value, id));

const month = computed(() => start.value?.month && new Date(`${start.value.month}-01T00:00:00Z`).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }));

onMounted(() => {
  map = createMap(svg.value!, (n) => { location.hash = link(n); });
  void load();
});
</script>

<template>
  <header>
    <div class="brand">
      <h1>Indonesian Music Atlas</h1>
      <a class="by" href="#/about">Made by 「ＲＩＣＫ」</a>
    </div>
    <nav class="nav" aria-label="Main">
      <a href="#/explore" :aria-current="connecting || telling || ['map', 'about'].includes(at.page) ? undefined : 'page'"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="8" /><circle cx="11" cy="11" r="2.5" /></svg>Explore</a>
      <a :href="from ? routeLink(from, to) : START" :aria-current="connecting ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="4" cy="17" r="2.6" /><circle cx="18" cy="5" r="2.6" /><path d="M6 15 16 7" /></svg>Connect</a>
      <a href="#/stories" :aria-current="telling ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 5h16M3 11h16M3 17h10" /></svg>Stories</a>
      <a href="#/map" :aria-current="at.page === 'map' ? 'page' : undefined"><svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="1.6" /><circle cx="4" cy="6" r="1.6" /><circle cx="17" cy="5" r="1.6" /><circle cx="6" cy="17" r="1.6" /><circle cx="18" cy="15" r="1.6" /></svg>Whole map</a>
    </nav>
    <div ref="finder" class="find" role="search">
      <svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="9.5" cy="9.5" r="6.5" /><path d="m14.5 14.5 5 5" /></svg>
      <input type="search" autocomplete="off" maxlength="100" aria-label="Find a band, record, person, label or style" placeholder="Find a band, record or person"
        :value="picking ? '' : q" @focus="picking && clear()" @input="picking = ''; q = ($event.target as HTMLInputElement).value" @keydown.esc="clear()">
      <div v-if="found && !picking" class="list hits">
        <a v-for="h in found" :key="`${h.type}-${h.id ?? h.name}`" :href="hitLink(h)" @click="clear()"><div>{{ h.name }}</div><span class="kind">{{ h.kind }}</span></a>
        <div v-if="searchFailed" class="row" role="alert">Search isn't answering. <button class="go alt" @click="search()">Try again</button></div>
        <p v-else-if="!found.length" role="status">Nothing by that name in the atlas.</p>
      </div>
    </div>
  </header>

  <div id="lead"></div>
  <p v-if="home" class="pitch">See who played on whose record</p>
  <p v-else-if="chosenGroup" class="pitch">{{ chosenGroup.name }}: who links to whom</p>

  <div class="map" :class="{ less: !home && !chosenGroup && at.page !== 'map', listed: connecting || opened }">
    <canvas v-if="at.page === 'map' && whole" ref="canvas" role="img" aria-label="Map of every act. Search above for the same acts as text."></canvas>
    <svg v-show="at.page !== 'map'" ref="svg" role="img" aria-label="Map of records, bands and people. The panel holds the same information as text."></svg>
    <div class="tools">
      <template v-if="at.page === 'map' && whole">
        <button aria-label="Zoom out" @click="wholeMap?.zoom(1 / 1.8)">−</button>
        <button aria-label="Zoom in" @click="wholeMap?.zoom(1.8)">+</button>
      </template>
      <a v-if="opened" href="#/explore">Back to the start</a>
    </div>
  </div>
  <ul v-if="graph && at.page !== 'map'" class="key" :class="{ extra: opened || connecting }" aria-label="What the map shows">
    <li v-if="graph.nodes.some((n) => n.type === 'record')"><i class="disc"></i>Record</li>
    <li><i class="dot"></i>Band or act</li>
    <li v-if="graph.nodes.some((n) => n.type === 'person')"><i class="dot person"></i>Other person</li>
    <li v-if="graph.edges.some((e) => !e.link && !e.near)"><i class="member"></i>Band member</li>
    <li v-if="graph.edges.some((e) => e.near)"><i class="near"></i>Share a record or a person, in any year</li>
    <li v-if="graph.edges.some((e) => e.link?.edition)"><i class="year">{{ graph.edges.find((e) => e.link?.edition)!.link!.edition }}</i>Credited from that later edition</li>
  </ul>

  <main ref="panel" class="panel" tabindex="-1">
    <p v-if="failed" role="alert">{{ failed }}</p>
    <p v-else-if="!graph || !start">Loading the map…</p>

    <template v-else-if="connecting">
      <div class="pick">
        <label>From
          <input type="search" autocomplete="off" maxlength="100" :value="picking === 'from' ? q : endName('from')" :placeholder="endName('from') || 'Type a name'"
            @focus="q = ''; picking = 'from'" @blur="q || (picking = '')" @input="picking = 'from'; q = ($event.target as HTMLInputElement).value">
        </label>
        <button class="swap" aria-label="Swap the two names" @click="setRoute(to, from)">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h15M14 3l4 4-4 4M19 15H4M8 11l-4 4 4 4" /></svg>
        </button>
        <label>To
          <input type="search" autocomplete="off" maxlength="100" :value="picking === 'to' ? q : endName('to')" :placeholder="endName('to') || 'Type a name'"
            @focus="q = ''; picking = 'to'" @blur="q || (picking = '')" @input="picking = 'to'; q = ($event.target as HTMLInputElement).value">
        </label>
      </div>
      <div v-if="found && picking" class="list">
        <a v-for="h in found" :key="h.id" :href="pickLink(h.id)" @click="names.set(h.id, h.name); clear()"><div>{{ h.name }}</div><span class="kind">{{ h.kind }}</span></a>
        <div v-if="searchFailed" class="row" role="alert">Search isn't answering. <button class="go alt" @mousedown.prevent @click="search()">Try again</button></div>
        <p v-else-if="!found.length">Nobody by that name in the atlas.</p>
      </div>
      <label class="check"><input type="checkbox" :checked="skip" @change="setRoute(from, to, !skip)">Skip compilations, so routes run through people</label>
      <div aria-live="polite">
        <p v-if="searching">Searching for the shortest route…</p>
        <p v-else-if="problem">{{ problem }}</p>
        <p v-else-if="!from || !to || from === to">Pick two different names to see how they connect.</p>
        <template v-else-if="steps && !steps.length">
          <h2>No route yet</h2>
          <p>{{ skip ? 'Without compilations, these two never meet. Untick “Skip compilations” to look again.' : 'Nothing in the atlas links these two.' }}</p>
        </template>
        <template v-else-if="steps">
          <h2>{{ steps[0]!.name }} to {{ steps.at(-1)!.name }} in {{ sentences.length }} steps</h2>
          <ol class="steps">
            <li v-for="e in sentences" :key="e.key">
              <a :href="link(e.artist)">{{ e.artist.name }}</a> {{ phrase(e.link) }} <a :href="link(e.to)">{{ e.to.name }}</a>
              {{ ' ' }}<span v-if="e.link && !e.link.verified" class="unsure-tag">Unverified</span>
              <span v-if="e.link?.edition" class="unsure-tag">From the {{ e.link.edition }} edition</span>
            </li>
          </ol>
        </template>
      </div>
    </template>

    <article v-else-if="telling" class="story">
      <p v-if="problem" role="alert">{{ problem }}</p>
      <template v-if="story">
        <h2>{{ story.title }}</h2>
        <p v-for="(text, i) in story.text" :key="i"><template v-for="(p, j) in parts(text)" :key="j"><a v-if="p.id && onStoryMap(p)" class="name" :href="link(p)">{{ p.text }}</a><template v-else>{{ p.text }}</template></template></p>
        <p v-if="graph.edges.some((e) => e.link?.edition)" class="small">A year on a line means the person is only credited from that edition on.</p>
        <h2>More stories</h2>
      </template>
      <ul class="rows">
        <li v-for="s in stories.filter((s) => s !== story)" :key="s.slug"><a :href="`#/story/${s.slug}`">{{ s.title }}</a><span class="small">{{ s.summary }}</span></li>
      </ul>
    </article>

    <section v-else-if="at.page === 'about'" class="about">
      <h2>About the atlas</h2>
      <p>Bands share members, singers guest on each other's records, and the same producers and players turn up everywhere. This atlas draws those links for Indonesian music, from 1920s recordings to today: over 13,000 acts on one map.</p>
      <p>Made by <a class="name" href="https://github.com/sake-maple" target="_blank" rel="me noopener">「ＲＩＣＫ」</a> as a personal project.</p>
      <h2>Ways in</h2>
      <ul class="rows">
        <li><a href="#/explore">Explore</a><span class="small">Start from an act, decade or genre, and click your way from one to the next.</span></li>
        <li><a :href="from ? routeLink(from, to) : START">Connect</a><span class="small">Pick two names and see the records and people between them.</span></li>
        <li><a href="#/stories">Stories</a><span class="small">Short tales of who worked with whom, drawn on the map.</span></li>
        <li><a href="#/map">Whole map</a><span class="small">Every act at once.</span></li>
      </ul>
      <h2>How it's made</h2>
      <p>The credits come from the data that Discogs publishes every month. An act is in if its Discogs profile says it's Indonesian. If the profile doesn't say, it's in when at least half its releases came out in Indonesia. Foreign acts show up only where they share a record with one of these.</p>
      <p>Connect looks for the shortest route from both ends at once, until the two searches meet. The site is built with TypeScript, Vue, D3, Fastify and PostgreSQL.</p>
      <h2>Something wrong or missing?</h2>
      <p>The atlas only knows what people have added to Discogs. Fix it there, and it will show here after a later monthly update.</p>
    </section>

    <template v-else>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <section v-if="artist">
        <h2>{{ artist.name }}</h2>
        <p class="small">
          <template v-if="artist.otherProfiles.length">Also credited as {{ artist.otherProfiles.join(', ') }} · </template>
          <a :href="`https://www.discogs.com/artist/${artist.id}`" target="_blank" rel="noopener">Open on Discogs</a>
        </p>
        <nav v-if="listening.length" class="tags" aria-label="Listen">
          <a v-for="s in listening" :key="s.name" :href="s.url" target="_blank" rel="noopener">Search on {{ s.name }}</a>
        </nav>
        <p v-if="artist.alsoKnownAs.length">Also known as
          <template v-for="(k, i) in artist.alsoKnownAs" :key="k.name">{{ i ? ', ' : '' }}<a v-if="k.id" class="name" :href="`#/artist/${k.id}`">{{ k.name }}</a><template v-else>{{ k.name }}</template></template>
        </p>
        <p v-for="d in artist.possibleDuplicates" :key="d.id" class="small">
          <span class="unsure-tag">Possible duplicate</span> of <a class="name" :href="`#/artist/${d.id}`">{{ d.name }}</a>: {{ d.reason }}. <a href="#/duplicates">How to fix it</a>
        </p>
        <p v-if="artist.members.length">Members, current and past:
          <template v-for="(m, i) in artist.members" :key="m.name">{{ i ? ', ' : '' }}<a v-if="m.id" class="name" :href="`#/artist/${m.id}`">{{ m.name }}</a><template v-else>{{ m.name }}</template></template>
        </p>
        <p v-if="artist.memberOf.length">Current or past member of
          <template v-for="(b, i) in artist.memberOf" :key="b.id">{{ i ? ', ' : '' }}<a class="name" :href="`#/artist/${b.id}`">{{ b.name }}</a></template>
        </p>
        <div class="row">
          <a class="go" :href="routeLink(artist.id, to === artist.id ? from : to)">Start route here</a>
          <a class="go alt" :href="routeLink(from === artist.id ? to : from, artist.id)">End route here</a>
        </div>
        <p v-if="onMap < works.length" class="small">The map shows {{ onMap }} of {{ works.length }} records. All of them are listed here.</p>
        <ul class="rows rail">
          <li v-for="w in works" :key="w.id">
            <a :href="`#/release/${w.id}`">{{ w.title }}</a>{{ yearOf(w) ? `, ${yearOf(w)}` : '' }}
            {{ ' ' }}<span v-if="unsure(w.credits)" class="unsure-tag">Unverified</span>
            <span v-if="editionOf(w.id)" class="unsure-tag">From the {{ editionOf(w.id) }} edition</span>
            <span class="small">{{ roles(w.credits) }}</span>
          </li>
        </ul>
      </section>
      <section v-if="pairs">
        <h2>Possible duplicates</h2>
        <p>These profiles may be the same person, or just have similar names. The atlas keeps them apart until someone confirms it. If you know, suggest the fix on Discogs, and it will show here after a later monthly update.</p>
        <label>Find a name in this list<input v-model="pairName" type="search" autocomplete="off" maxlength="100"></label>
        <p class="small" role="status">{{ pairProblem || (pairs.total ? `${count(pairs.total, 'pair')}. Profiles on the same record come first.` : pairName.trim() ? 'No pair with that name.' : 'None right now.') }}</p>
        <ul class="rows">
          <li v-for="p in pairs.pairs" :key="`${p.a.id}-${p.b.id}`">
            <a :href="`#/artist/${p.a.id}`">{{ p.a.name }}</a> and <a :href="`#/artist/${p.b.id}`">{{ p.b.name }}</a>
            <span class="small">{{ p.reason }} · On Discogs: <a :href="`https://www.discogs.com/artist/${p.a.id}`" target="_blank" rel="noopener">{{ p.a.id }}</a>, <a :href="`https://www.discogs.com/artist/${p.b.id}`" target="_blank" rel="noopener">{{ p.b.id }}</a></span>
          </li>
        </ul>
        <button v-if="pairs.pairs.length < pairs.total" class="go alt" @click="readPairs(pairs)">Show more ({{ pairs.pairs.length }} of {{ pairs.total }})</button>
      </section>
      <section v-if="release">
        <i class="sleeve" aria-hidden="true">{{ release.year ?? '?' }}</i>
        <h2>{{ release.title }}</h2>
        <p class="small">
          {{ [release.year, release.country, release.formats.join(' + ')].filter(Boolean).join(' · ') }} ·
          <a :href="`https://www.discogs.com/release/${release.id}`" target="_blank" rel="noopener">Open on Discogs</a>
        </p>
        <nav class="tags" aria-label="Listen">
          <a v-for="s in listening" :key="s.name" :href="s.url" target="_blank" rel="noopener">Search on {{ s.name }}</a>
          <button v-if="songCount" @click="toSongs">See {{ songCount === 1 ? 'the song' : `${songCount} songs` }}</button>
        </nav>
        <p class="small">
          <template v-for="(l, i) in release.labels" :key="i">{{ i ? ', ' : 'Label: ' }}<a v-if="l.id" :href="`#/label/${l.id}`">{{ l.name }}</a><template v-else>{{ l.name }}</template>{{ l.catalogNumber === 'none' ? '' : ` ${l.catalogNumber}` }}</template>
        </p>
        <nav v-if="release.genres.length || release.styles.length" class="tags" aria-label="Genres and styles">
          <a v-for="t in release.genres" :key="`g${t}`" :href="tagLink('genre', t)">{{ t }}</a>
          <a v-for="t in release.styles" :key="`s${t}`" :href="tagLink('style', t)">{{ t }}</a>
        </nav>
        <p v-if="lateCredits && wide" class="small">A year on a line means the person is only credited from that edition on.</p>
        <ul class="rows rail">
          <li v-for="c in people" :key="c[0]!.artistId ?? c[0]!.name">
            <a v-if="c[0]!.artistId" :href="`#/artist/${c[0]!.artistId}`">{{ c[0]!.name }}</a><b v-else>{{ c[0]!.name }}</b>
            {{ ' ' }}<span v-if="unsure(c)" class="unsure-tag">Unverified</span>
            <span class="small">{{ roles(c) }}</span>
          </li>
          <li v-if="!people.length">Discogs lists no credits for this version.</li>
        </ul>
        <template v-if="elsewhere.length">
          <h2>Only credited on other versions</h2>
          <ul class="rows rail">
            <li v-for="e in elsewhere" :key="e.key">
              <a :href="link(e.artist)">{{ e.artist.name }}</a>
              {{ ' ' }}<span v-if="!e.link!.verified" class="unsure-tag">Unverified</span>
              <span v-if="e.link!.edition" class="unsure-tag">From the {{ e.link!.edition }} edition</span>
              <span class="small">{{ [e.link!.main ? 'Main artist' : '', ...e.link!.roles].filter(Boolean).join(', ') || (e.link!.track ? 'Track artist' : 'Role unknown') }}</span>
            </li>
          </ul>
        </template>
        <template v-if="songList.length">
          <h2 id="songs" ref="songs-title" tabindex="-1">Songs</h2>
          <table class="songs" aria-labelledby="songs">
            <thead v-if="songColumns.length"><tr><th scope="col">Song</th><th v-for="[title] in songColumns" :key="title" scope="col">{{ title }}</th></tr></thead>
            <tbody>
              <tr v-for="(s, i) in songList" :key="i">
                <th v-if="s.heading" class="part" scope="rowgroup" :colspan="1 + songColumns.length">{{ s.title }}</th>
                <template v-else>
                  <th scope="row"><small v-if="s.position">{{ s.position }}</small> {{ s.title || 'Untitled' }}<div v-if="s.by.length" class="small"><Names :list="s.by" /></div></th>
                  <td v-for="[title, list] in songColumns" :key="title"><Names :list="s[list]" /></td>
                </template>
              </tr>
            </tbody>
          </table>
          <p v-if="songColumns.length" class="small">An empty space means Discogs names nobody for that song.</p>
        </template>
        <details v-if="release.versions.length" class="small versions" :open="release.versions.length < 8">
          <summary>{{ release.versions.length }} other {{ release.versions.length === 1 ? 'version' : 'versions' }}</summary>
          <ul><li v-for="v in release.versions" :key="v.id"><a :href="`#/release/${v.id}`">{{ [v.country, v.year].filter(Boolean).join(', ') || 'Unknown country' }}</a> {{ v.formats.join(' + ') }}</li></ul>
        </details>
      </section>
      <Teleport defer to="#lead" :disabled="wide">
        <section v-if="home" class="opener">
          <p class="small">The story on the map</p>
          <h2>{{ opener.title }}</h2>
          <p>{{ opener.summary }}</p>
          <div class="row">
            <a class="go" :href="`#/story/${opener.slug}`">Read the story</a>
            <a class="go alt" :href="from ? routeLink(from, to) : START">Connect two acts</a>
          </div>
        </section>
      </Teleport>
      <template v-if="at.page === 'map' && whole">
        <h2>{{ whole.acts.length.toLocaleString('en') }} acts, one map</h2>
        <p>{{ whole.connected.toLocaleString('en') }} of them connect through the records and people they share. Each dot is an act, and bigger dots have more records. Zoom in for more names, or open one to see its records.</p>
      </template>
      <h2 v-if="home || at.page === 'map'">Browse by decade</h2>
      <nav v-if="!artist && !release && !pairs" class="eras" aria-label="Records by decade">
        <a v-for="d in start.decades" :key="d.decade ?? 0" :href="`#/era/${d.decade ?? 'unknown'}`" :aria-current="at.page === 'era' && (at.id || null) === d.decade ? 'page' : undefined" :aria-label="`${d.decade ? `${d.decade}s` : 'Year unknown'}, ${count(d.records, 'record')}`" :title="d.decade ? `${d.decade}s` : 'Year unknown'">
          <span>{{ d.records }}</span><i :style="{ height: `${Math.max(3, (d.records / most) * 72)}px` }"></i>{{ d.decade ? `’${String(d.decade).slice(2)}s` : '?' }}
        </a>
      </nav>
      <h2 v-if="home || at.page === 'map'">Browse by genre</h2>
      <nav v-if="start.genres.length && !artist && !release && !pairs" class="tags" aria-label="Genres">
        <a v-for="name in start.genres" :key="name" :href="tagLink('genre', name)" :aria-current="at.page === 'genre' && at.name === name ? 'page' : undefined">{{ name }}</a>
      </nav>
      <div v-if="chosenGroup" class="list">
        <h2>{{ chosenGroup.name }}</h2>
        <p class="small">
          {{ count(chosenGroup.records, 'record') }} in the atlas{{ at.page !== 'era' ? '.' : at.id ? ', by the earliest year Discogs has for each. Some may be reissues of older music.' : ' without a year on Discogs.' }}
          <a v-if="at.page === 'label' && at.id > 0" class="inline" :href="`https://www.discogs.com/label/${at.id}`" target="_blank" rel="noopener">Open on Discogs</a>
        </p>
        <nav v-if="chosenGroup.styles.length" class="tags" aria-label="Styles"><a v-for="name in chosenGroup.styles" :key="name" :href="tagLink('style', name)">{{ name }}</a></nav>
        <p v-if="graph.nodes.length < chosenGroup.acts.length" class="small">The map shows the {{ graph.nodes.length }} acts with the most records.</p>
        <a v-for="a in chosenGroup.acts" :key="a.id" :href="`#/artist/${a.id}`"><div>{{ a.name }}</div><span>{{ count(a.records, 'record') }}</span></a>
        <p v-if="chosenGroup.actCount > chosenGroup.acts.length" class="small">The {{ chosenGroup.acts.length }} acts with the most records, of {{ chosenGroup.actCount }}.</p>
        <h2 v-if="at.page === 'label'">Records</h2>
        <a v-for="r in chosenGroup.listed" :key="r.id" :href="`#/release/${r.id}`"><div>{{ r.title }}</div><span>{{ at.page === 'label' ? r.year ?? '?' : 'Compilation' }}</span></a>
        <p v-if="chosenGroup.listedCount > chosenGroup.listed.length" class="small">The first {{ chosenGroup.listed.length }} of {{ chosenGroup.listedCount }}.</p>
      </div>
      <div v-else-if="!artist && !release && !pairs" class="list">
        <h2>Start with an act</h2>
        <p class="small">For each decade, the acts on the most compilations.</p>
        <a v-for="s in start.starts" :key="s.id" :href="`#/artist/${s.id}`"><div>{{ s.name }}</div><span>{{ s.decade }}s</span></a>
      </div>
    </template>

    <p class="small">
      Credits come from <a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a><template v-if="month">, {{ month }}</template>, plus a few unverified ones added by hand. Not complete. <a href="#/duplicates">Possible duplicates</a>. <a href="#/about">About</a>.
      Not affiliated with, sponsored or endorsed by Discogs.
    </p>
  </main>
</template>
