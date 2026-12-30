<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { buildGraph, eras, get, phrase, roles, starters, type ArtistDetail, type Credit, type Graph, type GraphData, type Node, type Pair, type ReleaseDetail, type Step } from './graph.ts';
import { createMap } from './map.ts';

// The address holds the page's state, so links can be shared and the back button works.
//   #/explore (the opening page)   #/route/<from>/<to>[/all]   #/artist/<id>   #/release/<id>   #/era/<decade or unknown>   #/map   #/duplicates
const START = '#/route/3675544/2544090'; // Fariz RM to Senyawa
const parse = () => {
  const [, page = '', a, b, all] = (location.hash || '#/explore').split('/');
  return { page, id: Number(a), to: Number(b), all: all === 'all' };
};
const at = ref(parse());
addEventListener('hashchange', () => { at.value = parse(); });

const graph = shallowRef<Graph>();
const failed = ref('');
const svg = useTemplateRef('svg');
const panel = useTemplateRef('panel');
let map: ReturnType<typeof createMap> | undefined;

const connecting = computed(() => at.value.page === 'route');
const from = ref(0), to = ref(0), skip = ref(true); // the last route, kept while exploring
const routeLink = (a: number, b: number, skipping = skip.value) => `#/route/${a}/${b}${skipping ? '' : '/all'}`;
const setRoute = (a: number, b: number, skipping = skip.value) => { location.hash = routeLink(a, b, skipping); };
const link = (n: { type: string; id: number }) => `#/${n.type === 'record' || n.type === 'release' ? 'release' : 'artist'}/${n.id}`;

const steps = shallowRef<Step[]>();
const artist = shallowRef<ArtistDetail>();
const release = shallowRef<ReleaseDetail>();
const pairs = shallowRef<Pair[]>();
const problem = ref('');

let latest = 0;
watch([at, graph], async () => {
  if (!graph.value) return;
  const mine = ++latest, { page, id, to: end, all } = at.value;
  if (page === 'route') { from.value = id; to.value = end; skip.value = !all; }
  let next: { steps?: Step[]; artist?: ArtistDetail; release?: ReleaseDetail; pairs?: Pair[] } = {}, error = '';
  try {
    if (page === 'route') next = await get<{ steps: Step[] }>(`/route?from=${id}&to=${end}&skipCompilations=${!all}`);
    if (page === 'artist') next = { artist: await get<ArtistDetail>(`/artists/${id}`) };
    if (page === 'duplicates') next = await get<{ pairs: Pair[] }>('/duplicates');
    if (page === 'release') next = { release: await get<ReleaseDetail>(`/releases/${id}`) };
  } catch (e) { error = e instanceof Error ? e.message : String(e); }
  if (mine !== latest) return; // a newer click has already replaced this one
  steps.value = next.steps; artist.value = next.artist; release.value = next.release; pairs.value = next.pairs; problem.value = error;
  highlight();
  if (panel.value) panel.value.scrollTop = 0;
}, { immediate: true });

const key = (s: { type: string; id: number }) => (s.type === 'release' ? `r${graph.value!.albumOf.get(s.id)}` : `a${s.id}`);
const between = (a: string, b: string) => graph.value!.edgeByKey.get(`${a}-${b}`) ?? graph.value!.edgeByKey.get(`${b}-${a}`);

const starts = computed(() => (graph.value ? starters(graph.value) : []));
const decades = computed(() => (graph.value ? eras(graph.value) : []));
const era = computed(() => (at.value.page === 'era' ? decades.value.find((e) => e.decade === (at.value.id || null)) : undefined));
const most = computed(() => Math.max(...decades.value.map((e) => e.records.length)));
const opened = shallowRef<Node[]>([]); // the last few clicked, oldest first. The map shows these and everything next to them
let onMap = new Set<string>();

function highlight() {
  const g = graph.value!, nodes = new Set<string>(), edges = new Set<string>();
  const list = steps.value ?? [];
  list.forEach((s, i) => {
    nodes.add(key(s));
    const other = list[i + 1];
    const edge = other && between(key(s), key(other));
    if (edge) edges.add(edge.key);
  });
  const chosen = artist.value ? g.byKey.get(`a${artist.value.id}`) : release.value ? g.byKey.get(`r${g.albumOf.get(release.value.id)}`) : undefined;
  if (chosen) {
    nodes.add(chosen.key);
    for (const e of chosen.links) { nodes.add(e.artist.key); nodes.add(e.to.key); edges.add(e.key); }
  }
  const page = at.value.page;
  if (chosen) opened.value = onMap.has(chosen.key) ? [...opened.value.filter((n) => n !== chosen), chosen].slice(-5) : [chosen]; // more than five gets crowded
  else opened.value = [];
  let keys = new Set(starts.value.map((s) => s.node.key));
  if (page === 'route') keys = nodes.size ? nodes : new Set([`a${from.value}`, `a${to.value}`].filter((k) => g.byKey.has(k)));
  else if (era.value) keys = new Set((era.value.acts.length ? era.value.acts.map((a) => a.node) : era.value.records).map((n) => n.key));
  else if (page === 'map') keys = new Set(g.byKey.keys());
  else if (chosen) keys = new Set(opened.value.flatMap((n) => [n.key, ...n.links.flatMap((e) => [e.artist.key, e.to.key])]));
  onMap = chosen ? keys : new Set();
  map?.show(keys, nodes, edges, chosen?.key, opened.value.length > 1);
}

/** One sentence per link: an artist on a record, or a member of a band. */
const sentences = computed(() => {
  const list = steps.value ?? [];
  return graph.value ? list.slice(1).flatMap((s, i) => between(key(list[i]!), key(s)) ?? []) : [];
});

const byName = (a: Node, b: Node) => a.name.localeCompare(b.name);
const choices = computed(() => [{ label: 'Bands', type: 'band' }, { label: 'Other acts', type: 'act' }, { label: 'People', type: 'person' }].map(({ label, type }) => ({
  label, nodes: (graph.value?.nodes ?? []).filter((n) => n.type === type).sort(byName),
})));

const people = computed(() => {
  const grouped = new Map<string, Credit[]>();
  for (const c of release.value?.credits ?? []) {
    if (c.kind === 'main' && !c.artistId) continue; // "Various"
    const key = String(c.artistId ?? c.name);
    grouped.set(key, [...(grouped.get(key) ?? []), c]);
  }
  return [...grouped.values()];
});
/** Versions of one album become one entry. */
const works = computed(() => {
  const grouped = new Map<number, { id: number; title: string; year: number | null; credits: Credit[] }>();
  for (const r of artist.value?.releases ?? []) {
    const id = graph.value?.albumOf.get(r.id) ?? r.id;
    const known = grouped.get(id);
    grouped.set(id, { id, title: graph.value?.byKey.get(`r${id}`)?.name ?? r.title, year: known?.year ?? r.year, credits: [...(known?.credits ?? []), ...r.credits] });
  }
  return [...grouped.values()];
});
const unsure = (credits: Credit[]) => credits.every((c) => !c.verified);

const q = ref('');
const found = shallowRef<Step[]>();
let timer = 0;
watch(q, (text) => {
  clearTimeout(timer);
  if (!text.trim()) { found.value = undefined; return; }
  timer = window.setTimeout(async () => {
    try {
      const { results } = await get<{ results: Step[] }>(`/search?q=${encodeURIComponent(text)}`);
      if (q.value === text) found.value = results;
    } catch { if (q.value === text) found.value = []; }
  }, 150);
});
const KIND = { record: 'Record', band: 'Band', act: 'Act', person: 'Person' };
const hits = computed(() => {
  const g = graph.value;
  if (!g || !found.value) return [];
  return found.value.flatMap((s) => g.byKey.get(s.type === 'release' ? `r${g.albumOf.get(s.id)}` : `a${s.id}`) ?? []);
});

const month = ref('');
const showAll = ref(false);
watch(showAll, (all) => map?.setShowAll(all));

onMounted(async () => {
  try {
    const data = await get<GraphData>('/graph');
    if (data.month) month.value = new Date(`${data.month}-01T00:00:00Z`).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    graph.value = buildGraph(data);
  } catch (e) { failed.value = e instanceof Error ? e.message : String(e); return; }
  await nextTick();
  if (!svg.value) return; // the page was closed while loading
  map = createMap(svg.value, graph.value, (n) => { location.hash = link(n); });
  highlight();
});
</script>

<template>
  <header>
    <h1>Indonesian Music Atlas</h1>
    <p>Discs are records, big dots bands and acts, small dots people. Dotted lines join bands and members. Click anything to see more.</p>
  </header>

  <div class="map">
    <svg ref="svg" role="img" aria-label="Map of records, bands and people. The panel holds the same information as text."></svg>
    <div class="tools">
      <button v-if="opened.length || at.page === 'map'" :aria-pressed="showAll" @click="showAll = !showAll">{{ showAll ? 'Key people only' : 'Show everyone' }}</button>
      <a v-if="opened.length || at.page === 'map'" href="#/explore">Start again</a>
      <a v-else-if="!connecting" href="#/map">Whole map</a>
    </div>
  </div>

  <main ref="panel" class="panel">
    <nav class="tabs">
      <a :href="from ? routeLink(from, to) : START" :aria-current="connecting ? 'page' : undefined">Connect</a>
      <a href="#/explore" :aria-current="connecting ? undefined : 'page'">Explore</a>
    </nav>

    <p v-if="failed" role="alert">{{ failed }}</p>
    <p v-else-if="!graph">Loading the map…</p>

    <template v-else-if="connecting">
      <div class="pick">
        <label>From
          <select :value="from" @change="setRoute(Number(($event.target as HTMLSelectElement).value), to)">
            <optgroup v-for="g in choices" :key="g.label" :label="g.label"><option v-for="n in g.nodes" :key="n.id" :value="n.id">{{ n.name }}</option></optgroup>
          </select>
        </label>
        <button class="swap" aria-label="Swap the two names" @click="setRoute(to, from)">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h15M14 3l4 4-4 4M19 15H4M8 11l-4 4 4 4" /></svg>
        </button>
        <label>To
          <select :value="to" @change="setRoute(from, Number(($event.target as HTMLSelectElement).value))">
            <optgroup v-for="g in choices" :key="g.label" :label="g.label"><option v-for="n in g.nodes" :key="n.id" :value="n.id">{{ n.name }}</option></optgroup>
          </select>
        </label>
      </div>
      <label class="check"><input type="checkbox" :checked="skip" @change="setRoute(from, to, !skip)">Skip compilations, so routes run through people</label>
      <div aria-live="polite">
        <p v-if="problem">{{ problem }}</p>
        <p v-else-if="from === to">Pick two different names to see how they connect.</p>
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
            </li>
          </ol>
        </template>
      </div>
    </template>

    <template v-else>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <section v-if="artist">
        <h2>{{ artist.name }}</h2>
        <p class="small">
          <template v-if="artist.otherProfiles.length">Also credited as {{ artist.otherProfiles.join(', ') }} · </template>
          <a :href="`https://www.discogs.com/artist/${artist.id}`" target="_blank" rel="noopener">Open on Discogs</a>
        </p>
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
        <ul class="rows">
          <li v-for="w in works" :key="w.id">
            <a :href="`#/release/${w.id}`">{{ w.title }}</a>{{ w.year ? `, ${w.year}` : '' }}
            {{ ' ' }}<span v-if="unsure(w.credits)" class="unsure-tag">Unverified</span>
            <span class="small">{{ roles(w.credits) }}</span>
          </li>
        </ul>
      </section>
      <section v-if="pairs">
        <h2>Possible duplicates</h2>
        <p>These profiles may be the same person, or just have similar names. The atlas keeps them apart until someone confirms it. If you know, suggest the fix on Discogs, and it will show here after a later monthly update.</p>
        <ul class="rows">
          <li v-for="p in pairs" :key="`${p.a.id}-${p.b.id}`">
            <a :href="`#/artist/${p.a.id}`">{{ p.a.name }}</a> and <a :href="`#/artist/${p.b.id}`">{{ p.b.name }}</a>
            <span class="small">{{ p.reason }} · On Discogs: <a :href="`https://www.discogs.com/artist/${p.a.id}`" target="_blank" rel="noopener">{{ p.a.id }}</a>, <a :href="`https://www.discogs.com/artist/${p.b.id}`" target="_blank" rel="noopener">{{ p.b.id }}</a></span>
          </li>
          <li v-if="!pairs.length">None right now.</li>
        </ul>
      </section>
      <section v-if="release">
        <h2>{{ release.title }}</h2>
        <p class="small">
          {{ [release.year, release.country, release.labels.map((l) => l.catalogNumber === 'none' ? l.name : `${l.name} ${l.catalogNumber}`).join(', '), release.formats.join(' + '), release.companies.map((c) => `${c.role} ${c.name}`).join(', ')].filter(Boolean).join(' · ') }} ·
          <a :href="`https://www.discogs.com/release/${release.id}`" target="_blank" rel="noopener">Open on Discogs</a>
        </p>
        <details v-if="release.versions.length" class="small versions" :open="release.versions.length < 8">
          <summary>{{ release.versions.length }} other {{ release.versions.length === 1 ? 'version' : 'versions' }}</summary>
          <ul><li v-for="v in release.versions" :key="v.id"><a :href="`#/release/${v.id}`">{{ [v.country, v.year].filter(Boolean).join(', ') || 'Unknown country' }}</a> {{ v.formats.join(' + ') }}</li></ul>
        </details>
        <ul class="rows">
          <li v-for="c in people" :key="c[0]!.artistId ?? c[0]!.name">
            <a v-if="c[0]!.artistId" :href="`#/artist/${c[0]!.artistId}`">{{ c[0]!.name }}</a><b v-else>{{ c[0]!.name }}</b>
            {{ ' ' }}<span v-if="unsure(c)" class="unsure-tag">Unverified</span>
            <span class="small">{{ roles(c) }}</span>
          </li>
          <li v-if="!people.length">Discogs lists no credits for this version.</li>
        </ul>
      </section>
      <label>Find a band, record or person<input v-model="q" type="search" autocomplete="off" maxlength="100"></label>
      <nav v-if="!found && !artist && !release && !pairs" class="eras" aria-label="Records by decade">
        <a v-for="e in decades" :key="e.name" :href="`#/era/${e.decade ?? 'unknown'}`" :aria-current="e === era ? 'page' : undefined" :aria-label="`${e.name}, ${e.records.length} records`" :title="e.name">
          <span>{{ e.records.length }}</span><i :style="{ height: `${Math.max(3, (e.records.length / most) * 72)}px` }"></i>{{ e.decade ? e.name : '?' }}
        </a>
      </nav>
      <div v-if="era && !found" class="list">
        <h2>{{ era.name }}</h2>
        <p class="small">{{ era.records.length }} {{ era.records.length === 1 ? 'record' : 'records' }} in the atlas{{ era.decade ? ', by the earliest year Discogs has for each. Some may be reissues of older music.' : ' have no year on Discogs.' }}</p>
        <a v-for="a in era.acts" :key="a.node.key" :href="link(a.node)"><div>{{ a.node.name }}</div><span>{{ a.records }} {{ a.records === 1 ? 'record' : 'records' }}</span></a>
        <a v-for="r in era.compilations" :key="r.key" :href="link(r)"><div>{{ r.name }}</div><span>Compilation</span></a>
      </div>
      <div v-else-if="!found && !artist && !release && !pairs" class="list">
        <h2>Or start with one of these</h2>
        <a v-for="s in starts" :key="s.node.key" :href="link(s.node)"><div>{{ s.node.name }}</div><span>{{ s.decade }}s</span></a>
      </div>
      <div v-if="found" class="list">
        <a v-for="n in hits" :key="n.key" :href="link(n)"><div>{{ n.name }}</div><span>{{ KIND[n.type] }}</span></a>
        <p v-if="!hits.length">Nothing by that name in the atlas.</p>
      </div>
    </template>

    <p class="small">
      Credits come from <a href="https://www.discogs.com/" target="_blank" rel="noopener">Discogs</a><template v-if="month">, {{ month }}</template>, plus a few unverified ones added by hand. Not complete. <a href="#/duplicates">Possible duplicates</a>.
      Not affiliated with, sponsored or endorsed by Discogs or Aksara Records.
    </p>
  </main>
</template>
