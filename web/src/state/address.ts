// The address holds the page's state, so links can be shared and the back button works.
//   #/explore (the opening page)   #/route/<from>/<to>[/all]   #/artist/<id>   #/release/<id>   #/map[/<act>]
//   #/song/<title and writer>   #/era/<decade or unknown>   #/genre/<name>   #/style/<name>   #/label/<id>   #/duplicates   #/about   #/how-it-was-built   #/stories   #/story/<slug>
import { computed, ref } from 'vue';

export const PAGES = [
  '',
  'explore',
  'route',
  'artist',
  'release',
  'song',
  'map',
  'era',
  'genre',
  'style',
  'label',
  'duplicates',
  'about',
  'how-it-was-built',
  'stories',
  'story',
];
const parse = () => {
  const [, page = '', a, b, all] = (location.hash || '#/explore').split('/');
  let name = a ?? '';
  try {
    name = decodeURIComponent(name);
  } catch {
    /* a broken link: no group has this name */
  }
  return { page, name, id: Number(a), to: Number(b), all: all === 'all' };
};
export const at = ref(parse());
export const from = ref(0),
  to = ref(0),
  skip = ref(true); // the last route, kept while exploring
const remember = () => {
  const { page, id, to: end, all } = at.value;
  if (page === 'route') {
    from.value = id || 0;
    to.value = end || 0;
    skip.value = !all;
  }
};
remember();
addEventListener('hashchange', () => {
  at.value = parse();
  remember();
});

export const connecting = computed(() => at.value.page === 'route');
export const telling = computed(() => ['stories', 'story'].includes(at.value.page));

export const open = (hash: string) => {
  location.hash = hash;
};
export const link = (n: { type: string; id: number | string }) =>
  `#/${n.type === 'record' ? 'release' : ['release', 'label', 'song'].includes(n.type) ? n.type : 'artist'}/${n.id}`;
export const tagLink = (kind: 'genre' | 'style', name: string) => `#/${kind}/${encodeURIComponent(name)}`;
export const routeLink = (a: number, b: number, skipping = skip.value) => `#/route/${a}/${b}${skipping ? '' : '/all'}`;
/** The last route, or God Bless to White Shoes And The Couples Company. */
export const connectLink = computed(() => (from.value ? routeLink(from.value, to.value) : '#/route/2305947/1175876'));
