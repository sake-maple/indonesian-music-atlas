// What is open now. load() reads a page's data and changes everything at once, so the map and the panel always agree.
import { computed, reactive, ref, shallowRef } from 'vue';
import type { Whole } from '../../../src/whole.ts';
import { get, type ArtistDetail, type Group, type MapData, type Pairs, type ReleaseDetail, type Route, type Start, type Step } from '../lib/api.ts';
import { keys, stories } from '../lib/stories.ts';
import { buildGraph, type Edge, type Graph } from '../map/graph.ts';
import { at, connecting, home, PAGES, telling } from './address.ts';
import { wide } from './screen.ts';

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
export const names = reactive(new Map([[2305947, 'God Bless'], [1175876, 'White Shoes And The Couples Company']])); // for the two ends of a route

/** The opening page, which is also what shows when a page can't open. */
const front = computed(() => (graph.value ? !(artist.value || release.value || pairs.value || group.value || telling.value || at.value.page === 'about' || (at.value.page === 'map' && whole.value)) : home.value));
/** These pages have no map and take the full width. */
export const full = computed(() => connecting.value || front.value);
export const opened = computed(() => !!artist.value || !!release.value); // the map shows it and everything next to it
export const story = computed(() => (at.value.page === 'story' ? stories.find((s) => s.slug === at.value.name) : undefined));
export const title = computed(() => {
  const ends = steps.value?.length ? `${steps.value[0]!.name} to ${steps.value.at(-1)!.name}` : 'Connect';
  const fixed: Record<string, string> = { route: ends, map: 'Whole map', duplicates: 'Possible duplicates', about: 'About', stories: 'Stories' };
  return artist.value?.name ?? release.value?.title ?? group.value?.name ?? story.value?.title ?? fixed[at.value.page];
});

export const key = (s: { type: string; id: number }) => (s.type === 'release' ? `r${graph.value!.albumOf.get(s.id)}` : `a${s.id}`);
export const between = (a: string, b: string) => graph.value!.edgeByKey.get(`${a}-${b}`) ?? graph.value!.edgeByKey.get(`${b}-${a}`);
/** The links of a route in order. forward: it runs from the artist to the record or band, not back. */
export interface Hop { edge: Edge; forward: boolean }
export const hops = computed<Hop[]>(() => {
  const keys = graph.value ? (steps.value ?? []).map(key) : [];
  return keys.slice(1).map((k, i) => { const edge = between(keys[i]!, k)!; return { edge, forward: edge.artist.key === keys[i] }; });
});

/** What the map draws: this part of the atlas, and what is lit up on it. */
export const shown = shallowRef<{ graph: Graph; nodes: Set<string>; edges: Set<string>; chosen: string }>();
function show(chosen: string) {
  const g = graph.value!, nodes = new Set(chosen ? [chosen] : []), edges = new Set<string>();
  for (const e of g.byKey.get(chosen)?.links ?? []) { nodes.add(e.artist.key); nodes.add(e.to.key); edges.add(e.key); }
  shown.value = { graph: g, nodes, edges, chosen };
}

let opening: Promise<MapData> | undefined;
const openingMap = () => (opening ??= get<MapData>(`/map?only=${keys(opener)}`).catch((e) => { opening = undefined; throw e; }));
export const getPairs = (name = '', skip = 0) => get<Pairs>(`/duplicates?q=${encodeURIComponent(name.trim())}&skip=${skip}`);

/** A hundred acts are too many for a phone, so it gets the 30 with the most records. */
function biggest({ acts, map }: Group): MapData {
  if (wide.value || acts.length <= 30) return map;
  const keep = new Set(acts.slice(0, 30).map((a) => a.id));
  return { ...map, artists: map.artists.filter((a) => keep.has(a.id)), members: map.members.filter((m) => keep.has(m.bandId) && keep.has(m.memberId)), links: map.links.filter((l) => keep.has(l.artistId)), near: map.near?.filter(([a, b]) => keep.has(a) && keep.has(b)) };
}

interface Data { steps?: Step[]; artist?: ArtistDetail; release?: ReleaseDetail; pairs?: Pairs; group?: Group; map?: MapData }
async function read({ page, name, id, to: end, all }: typeof at.value): Promise<Data> {
  if (!PAGES.includes(page) || (page === 'story' && !story.value)) throw new Error('That is not in the atlas.');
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
  if (['era', 'genre', 'style', 'label'].includes(page)) { const group = await get<Group>(`/group?kind=${page}&name=${encodeURIComponent(name)}&id=${id || 0}`); return { group, map: biggest(group) }; }
  return {};
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
let latest = 0;
/** Opens the page in the address. False if a newer click has already replaced it, or the site can't start. */
export async function load(): Promise<boolean> {
  const mine = ++latest, { page, id, to: end } = at.value;
  searching.value = page === 'route' && !!id && !!end && id !== end;
  const first = Promise.all([start.value ?? get<Start>('/start'), openingMap()]);
  first.catch(() => {}); // handled below, after the page's own data
  let next: Data = {}, error = '', openingData: MapData;
  try { next = await read(at.value); } catch (e) { error = reason(e); }
  try { [start.value, openingData] = await first; failed.value = ''; } catch (e) { failed.value = reason(e); return false; }
  if (mine !== latest) return false;
  openerGraph.value ??= buildGraph(openingData);
  graph.value = next.map ? buildGraph(next.map) : openerGraph.value;
  steps.value = next.steps; artist.value = next.artist; release.value = next.release; pairs.value = next.pairs; group.value = next.group; problem.value = error; searching.value = false;
  // The dot's own key can differ from the address: a merged profile, or another version of the album.
  show(next.artist ? `a${next.artist.id}` : next.release ? key({ type: 'release', id: next.release.id }) : '');
  return true;
}
