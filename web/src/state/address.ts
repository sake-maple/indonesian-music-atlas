// The address holds the page's state, so links can be shared and the back button works.
//   / (the opening page)   /route/<from>/<to>[/all]   /artist/<id>   /release/<id>   /map[/<act>]
//   /song/<title and writer>   /era/<decade or unknown>   /genre/<name>   /style/<name>   /label/<id>   /studio/<id>   /duplicates   /new[/<month>]   /on-this-day[/<01-02>]   /about   /contact   /how-it-was-built   /stories   /story/<slug>
// The same address after /id is that page in Indonesian, such as /id/artist/<id>. /id is its opening page.
// src/pages.ts gives each of these a title and picture for shared links, so a new kind of page goes there too.
import { computed, ref } from 'vue';
import { split, translate } from '../lib/language.ts';

export const PAGES = [
  '',
  'route',
  'artist',
  'release',
  'song',
  'map',
  'era',
  'genre',
  'style',
  'label',
  'studio',
  'duplicates',
  'new',
  'on-this-day',
  'about',
  'contact',
  'how-it-was-built',
  'stories',
  'story',
];
/** Before 2027 every address was behind a #, such as /#/artist/1797393. Those links are still around. */
const modern = () => {
  const old = location.hash.match(/^#(\/([a-z-]+(\/.*)?)?)$/)?.[1]?.replace(/^\/explore$/, '/');
  // What other sites add to a link, such as ?fbclid=..., goes too, so that it isn't shared again.
  if (old || location.search) history.replaceState(history.state, '', old ?? location.pathname);
};
const parse = () => {
  modern();
  const { lang, path } = split(location.pathname);
  const [, page = '', a, b, all] = path.split('/');
  let name = a ?? '';
  try {
    name = decodeURIComponent(name);
  } catch {
    /* a broken link: no group has this name */
  }
  return { lang, path, page, name, id: Number(a), to: Number(b), all: all === 'all' };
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
const follow = () => {
  at.value = parse();
  remember();
};
addEventListener('popstate', follow); // Back, Forward, and an old address typed over this one

export const connecting = computed(() => at.value.page === 'route');
export const telling = computed(() => ['stories', 'story'].includes(at.value.page));

export const open = (path: string) => {
  if (path === location.pathname) return;
  history.pushState(null, '', path);
  follow();
};
/** A click on a link of the site changes the page without loading everything again. Other clicks, such as for a new tab, are the browser's. */
addEventListener('click', (e) => {
  const a = e.target instanceof Element ? e.target.closest('a') : null;
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (a.target || a.origin !== location.origin) return;
  e.preventDefault();
  open(a.pathname);
});
/** An address in the language of the page. Every link of the site goes through this, or through the ones below. */
export const local = (path: string) => translate(path, at.value.lang);
export const link = (n: { type: string; id: number | string }) =>
  local(
    `/${n.type === 'record' ? 'release' : ['release', 'label', 'studio', 'song'].includes(n.type) ? n.type : 'artist'}/${n.id}`,
  );
export const tagLink = (kind: 'genre' | 'style', name: string) => local(`/${kind}/${encodeURIComponent(name)}`);
export const routeLink = (a: number, b: number, skipping = skip.value) =>
  local(`/route/${a}/${b}${skipping ? '' : '/all'}`);
/** The last route, or God Bless to White Shoes And The Couples Company. */
export const connectLink = computed(() =>
  from.value ? routeLink(from.value, to.value) : local('/route/2305947/1175876'),
);
