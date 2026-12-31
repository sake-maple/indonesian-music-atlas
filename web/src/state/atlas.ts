// What is open now. load() reads a page's data and changes everything at once, so the map and the panel always agree.
import { computed, reactive, ref, shallowRef } from 'vue';
import type { Whole } from '../../../src/whole.ts';
import { get, MISSING, type ArtistDetail, type Group, type MapData, type Pairs, type ReleaseDetail, type Route, type Start, type Step } from '../lib/api.ts';
import { keys, stories } from '../lib/stories.ts';
import { buildGraph, type Edge, type Graph } from '../map/graph.ts';
import { at, connecting, PAGES, telling } from './address.ts';

export const opener = stories[0]!; // the chart on the opening page
export const openerGraph = shallowRef<Graph>();
export const start = shallowRef<Start>(); // the opening page, with the decades and genres other pages also show
export const whole = shallowRef<Whole>();
export const graph = shallowRef<Graph>(); // only the part of the atlas on the map now
export const steps = shallowRef<Step[]>();
export const artist = shallowRef<ArtistDetail>();
export const release = shallowRef<ReleaseDetail>();
export const pairs = shallowRef<Pairs>(); // the possible duplicates read so far
export const group = shallowRef<Group>(); // the decade, genre, style or label being looked at
export const failed = ref(''); // the site can't start
export const problem = ref(''); // this page can't open
export const searching = ref(false); // for a route
export const loading = ref(false); // the next page takes a while
export const tries = ref(0); // goes up to load the same page again
export const names = reactive(new Map([[2305947, 'God Bless'], [1175876, 'White Shoes And The Couples Company']])); // for the two ends of a route

/** The opening page, or a page that can't open. Before anything is here, the address tells which pages will need the full width. */
const WIDE = ['', 'explore', 'artist', 'release', 'era', 'genre', 'style', 'label'];
const front = computed(() => (graph.value ? !(artist.value || release.value || pairs.value || group.value || telling.value || at.value.page === 'about' || (at.value.page === 'map' && whole.value)) : WIDE.includes(at.value.page)));
/** These pages have no map and take the full width. */
export const full = computed(() => connecting.value || !!artist.value || !!release.value || !!group.value || front.value);
export const story = computed(() => (at.value.page === 'story' ? stories.find((s) => s.slug === at.value.name) : undefined));
export const title = computed(() => {
  const ends = steps.value?.length ? `${steps.value[0]!.name} to ${steps.value.at(-1)!.name}` : 'Connect';
  const fixed: Record<string, string> = { route: ends, map: 'Whole map', duplicates: 'Possible duplicates', about: 'About', stories: 'Stories' };
  return artist.value?.name ?? release.value?.title ?? group.value?.name ?? story.value?.title ?? (problem.value ? undefined : Object.hasOwn(fixed, at.value.page) ? fixed[at.value.page] : undefined);
});

export const key = (s: { type: string; id: number }) => (s.type === 'release' ? `r${graph.value!.albumOf.get(s.id)}` : `a${s.id}`);
export const between = (a: string, b: string) => graph.value!.edgeByKey.get(`${a}-${b}`) ?? graph.value!.edgeByKey.get(`${b}-${a}`);
/** The links of a route in order. forward: it runs from the artist to the record or band, not back. */
export interface Hop { edge: Edge; forward: boolean }
export const hops = computed<Hop[]>(() => {
  const keys = graph.value ? (steps.value ?? []).map(key) : [];
  return keys.slice(1).map((k, i) => { const edge = between(keys[i]!, k)!; return { edge, forward: edge.artist.key === keys[i] }; });
});

/** What the map draws: a story, or the opening one behind pages about something else. */
export const shown = shallowRef<Graph>();
export const pointed = ref(0); // the act to point out on the whole map

let opening: Promise<MapData> | undefined;
const openingMap = () => (opening ??= get<MapData>(`/map?only=${keys(opener)}`).catch((e) => { opening = undefined; throw e; }));
export const getPairs = (name = '', skip = 0) => get<Pairs>(`/duplicates?q=${encodeURIComponent(name.trim())}&skip=${skip}`);

const GROUPS = ['era', 'genre', 'style', 'label'];
interface Data { steps?: Step[]; artist?: ArtistDetail; release?: ReleaseDetail; pairs?: Pairs; group?: Group; map?: MapData }
async function read({ page, name, id, to: end, all }: typeof at.value): Promise<Data> {
  if (!PAGES.includes(page) || (page === 'story' && !story.value) || (GROUPS.includes(page) && !name)) throw new Error(MISSING);
  const near = () => get<MapData>(`/map?open=${page === 'artist' ? 'a' : 'r'}${id}`);
  if (page === 'route' && id && end) {
    const route = await get<Route>(`/route?from=${id}&to=${end}&skipCompilations=${!all}`);
    names.set(id, route.from.name).set(end, route.to.name);
    return route;
  }
  if (page === 'artist') { const [artist, map] = await Promise.all([get<ArtistDetail>(`/artists/${id}`), near()]); names.set(artist.id, artist.name); return { artist, map }; }
  if (page === 'release') { const [release, map] = await Promise.all([get<ReleaseDetail>(`/releases/${id}`), near()]); return { release, map }; }
  if (page === 'duplicates') return { pairs: await getPairs() };
  if (page === 'story') return { map: await get<MapData>(`/map?only=${keys(story.value!)}`) };
  if (page === 'map') whole.value ??= await get<Whole>('/whole');
  if (GROUPS.includes(page)) { const group = await get<Group>(`/group?kind=${page}&name=${encodeURIComponent(name)}&id=${id || 0}`); return { group, map: group.map }; }
  return {};
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
let latest = 0;
/** Opens the page in the address. False if a newer click has already replaced it, or the site can't start. */
export async function load(): Promise<boolean> {
  const mine = ++latest, { page, id, to: end } = at.value;
  searching.value = page === 'route' && !!id && !!end && id !== end;
  const slow = setTimeout(() => { loading.value = !!graph.value && !searching.value; }, 300); // a quick page needs no sign
  const done = () => { clearTimeout(slow); if (mine === latest) loading.value = false; };
  const first = Promise.all([start.value ?? get<Start>('/start'), openingMap()]);
  first.catch(() => {}); // handled below, after the page's own data
  let next: Data = {}, error = '', openingData: MapData;
  try { next = await read(at.value); } catch (e) { error = reason(e); }
  try { [start.value, openingData] = await first; failed.value = ''; } catch (e) { done(); if (mine === latest) failed.value = reason(e); return false; }
  done();
  if (mine !== latest) return false;
  openerGraph.value ??= buildGraph(openingData);
  graph.value = next.map ? buildGraph(next.map) : openerGraph.value;
  steps.value = next.steps; artist.value = next.artist; release.value = next.release; pairs.value = next.pairs; group.value = next.group; problem.value = error; searching.value = false;
  shown.value = graph.value; pointed.value = 0;
  return true;
}
