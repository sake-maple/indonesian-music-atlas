// What is open now. load() reads a page's data and changes everything at once, so its parts always agree.
import { computed, reactive, ref, shallowRef } from 'vue';
import type { Whole } from '../../../src/whole.ts';
import {
  get,
  MISSING,
  type ArtistDetail,
  type Day,
  type Group,
  type MapData,
  type MonthNews,
  type Pairs,
  type ReleaseDetail,
  type SongDetail,
  type Route,
  type Start,
  type Step,
} from '../lib/api.ts';
import { WORDS, wordsOf } from '../lib/language.ts';
import { dayTitle, todayHere } from '../lib/day.ts';
import { keys, stories } from '../lib/stories.ts';
import { newsTitle } from '../lib/words.ts';
import { buildGraph, type Edge, type Graph } from '../map/graph.ts';
import { at, PAGES } from './address.ts';

export const opener = stories[0]!; // the chart on the opening page
export const openerGraph = shallowRef<Graph>();
export const start = shallowRef<Start>(); // the opening page, with the decades and genres other pages also show
export const whole = shallowRef<Whole>();
export const graph = shallowRef<Graph>(); // only the part of the atlas this page is about
export const steps = shallowRef<Step[]>();
export const artist = shallowRef<ArtistDetail>();
export const release = shallowRef<ReleaseDetail>();
export const song = shallowRef<SongDetail>();
export const pairs = shallowRef<Pairs>(); // the possible duplicates read so far
export const news = shallowRef<MonthNews>(); // what a month brought
export const day = shallowRef<Day>(); // what came out on a day of the year
export const today = shallowRef<Day>(); // the same for the visitor's own date, on the opening page
export const group = shallowRef<Group>(); // the decade, genre, style, label or studio being looked at
export const failed = ref(''); // the site can't start
export const problem = ref(''); // this page can't open
export const searching = ref(false); // for a route
export const loading = ref(false); // the next page takes a while
export const tries = ref(0); // goes up to load the same page again
export const names = reactive(
  new Map([
    [2305947, 'God Bless'],
    [1175876, 'White Shoes And The Couples Company'],
  ]),
); // for the two ends of a route

/** The address of the page on the screen. It changes with the data, so the old page stays until the next one is ready. */
export const opened = shallowRef(at.value);
/** The words around the page, in the language of its address: header, search, footer and errors. */
export const frame = computed(() => WORDS[opened.value.lang]);
/** The words of the page itself, which are English as long as it isn't translated. */
export const words = computed(() => (problem.value ? frame.value : wordsOf(opened.value.page, opened.value.lang)));
/** Every page but the whole map takes the full width. */
export const full = computed(() => opened.value.page !== 'map' || !!problem.value);
const storyAt = ({ page, name }: typeof at.value) =>
  page === 'story' ? stories.find((s) => s.slug === name) : undefined;
export const story = computed(() => storyAt(opened.value));
/** The act chosen on the whole map. */
export const chosen = computed(() =>
  opened.value.page === 'map' && opened.value.id ? whole.value?.acts.find((a) => a[0] === opened.value.id) : undefined,
);
export const title = computed(() => {
  const ends = steps.value?.length ? `${steps.value[0]!.name} to ${steps.value.at(-1)!.name}` : 'Connect';
  const fixed: Record<string, string> = {
    route: ends,
    map: chosen.value ? `${chosen.value[1]} on the map` : 'Whole map',
    duplicates: 'Possible duplicates',
    new: news.value ? newsTitle(opened.value.name && news.value.month) : '',
    'on-this-day': day.value ? dayTitle(opened.value.name && day.value.day) : '',
    about: 'About',
    'how-it-was-built': 'How it was built',
    stories: 'Stories',
  };
  return (
    artist.value?.name ??
    release.value?.title ??
    song.value?.title ??
    group.value?.name ??
    story.value?.title ??
    (problem.value ? undefined : Object.hasOwn(fixed, at.value.page) ? fixed[at.value.page] : undefined)
  );
});

export const key = (s: { type: string; id: number }) =>
  s.type === 'release' ? `r${graph.value!.albumOf.get(s.id)}` : `a${s.id}`;
export const between = (a: string, b: string) =>
  graph.value!.edgeByKey.get(`${a}-${b}`) ?? graph.value!.edgeByKey.get(`${b}-${a}`);
/** The links of a route in order. forward: it runs from the artist to the record or band, not back. */
export interface Hop {
  edge: Edge;
  forward: boolean;
}
export const hops = computed<Hop[]>(() => {
  const stops = graph.value ? (steps.value ?? []).map(key) : [];
  return stops.slice(1).map((k, i) => {
    const edge = between(stops[i]!, k)!;
    return { edge, forward: edge.artist.key === stops[i] };
  });
});

export const pointed = ref(0); // the act in a list that the pointer or focus is on

let opening: Promise<MapData> | undefined;
const openingMap = () =>
  (opening ??= get<MapData>(`/map?only=${keys(opener)}`).catch((e) => {
    opening = undefined;
    throw e;
  }));
export const getPairs = (name = '', skip = 0) =>
  get<Pairs>(`/duplicates?q=${encodeURIComponent(name.trim())}&skip=${skip}`);

export const getDay = (on: string) => get<Day>(`/day?day=${encodeURIComponent(on)}`);

const GROUPS = ['era', 'genre', 'style', 'label', 'studio'];
interface Data {
  steps?: Step[];
  artist?: ArtistDetail;
  release?: ReleaseDetail;
  song?: SongDetail;
  pairs?: Pairs;
  news?: MonthNews;
  day?: Day;
  group?: Group;
  map?: MapData;
}
async function read(address: typeof at.value): Promise<Data> {
  const { page, name, id, to: end, all } = address,
    tale = storyAt(address);
  if (!PAGES.includes(page) || (page === 'story' && !tale) || ([...GROUPS, 'song'].includes(page) && !name))
    throw new Error(MISSING);
  const near = () => get<MapData>(`/map?open=${page === 'artist' ? 'a' : 'r'}${id}`);
  if (page === 'route' && id && end) {
    const route = await get<Route>(`/route?from=${id}&to=${end}&skipCompilations=${!all}`);
    names.set(id, route.from.name).set(end, route.to.name);
    return route;
  }
  if (page === 'artist') {
    const [who, map] = await Promise.all([get<ArtistDetail>(`/artists/${id}`), near()]);
    names.set(who.id, who.name);
    return { artist: who, map };
  }
  if (page === 'release') {
    const [record, map] = await Promise.all([get<ReleaseDetail>(`/releases/${id}`), near()]);
    return { release: record, map };
  }
  if (page === 'song') return { song: await get<SongDetail>(`/songs/${encodeURIComponent(name)}`) };
  if (page === 'duplicates') return { pairs: await getPairs() };
  if (page === 'new') return { news: await get<MonthNews>(`/new${name ? `?month=${encodeURIComponent(name)}` : ''}`) };
  if (page === 'on-this-day') return { day: await getDay(name || todayHere()) };
  if (tale) return { map: await get<MapData>(`/map?only=${keys(tale)}`) };
  if (page === 'map') {
    whole.value ??= await get<Whole>('/whole');
    if (name && !whole.value.acts.some((a) => a[0] === id)) throw new Error(MISSING);
  }
  if (GROUPS.includes(page)) {
    const acts = await get<Group>(`/group?kind=${page}&name=${encodeURIComponent(name)}&id=${id || 0}`);
    return { group: acts, map: acts.map };
  }
  return {};
}

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
let latest = 0;
/** Shows Connect while it looks for a route. False if it isn't any more. */
export function search(): boolean {
  if (searching.value) opened.value = at.value;
  return searching.value;
}
/** Reads the page in the address. Returns what puts it on the screen, or nothing if a newer click has already replaced it or the site can't start. */
export async function load(): Promise<(() => boolean) | undefined> {
  const mine = ++latest,
    address = at.value,
    { page, id, to: end } = address;
  searching.value = page === 'route' && !!id && !!end && id !== end;
  if (!graph.value || (page === 'route' && opened.value.page === page)) opened.value = address; // the first page has no old one, and Connect stays
  const slow = setTimeout(() => {
    loading.value = !!graph.value && !searching.value;
  }, 300); // a quick page needs no sign
  const done = () => {
    clearTimeout(slow);
    if (mine === latest) loading.value = false;
  };
  const first = Promise.all([start.value ?? get<Start>('/start'), openingMap()]);
  first.catch(() => {}); // handled below, after the page's own data
  let next: Data = {},
    error = '',
    openingData: MapData;
  try {
    next = await read(address);
  } catch (e) {
    error = reason(e);
  }
  try {
    [start.value, openingData] = await first;
    failed.value = '';
  } catch (e) {
    done();
    if (mine === latest) failed.value = reason(e);
    return undefined;
  }
  done();
  return () => {
    if (mine !== latest) return false;
    openerGraph.value ??= buildGraph(openingData);
    graph.value = next.map ? buildGraph(next.map) : openerGraph.value;
    steps.value = next.steps;
    artist.value = next.artist;
    release.value = next.release;
    song.value = next.song;
    pairs.value = next.pairs;
    news.value = next.news;
    day.value = next.day;
    group.value = next.group;
    problem.value = error;
    searching.value = false;
    opened.value = address;
    pointed.value = 0;
    return true;
  };
}
