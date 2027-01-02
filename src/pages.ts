// The site's pages as others see them before opening one: the title, words and picture of a shared link, and the list for search engines.
// The page itself is the same file for every address. web/src/state/address.ts reads the address again and fills it.
import type { Pool } from 'pg';
import { some, writers } from '../web/src/lib/credits.ts';
import { isDay } from '../web/src/lib/day.ts';
import type { Words } from '../web/src/lib/english.ts';
import { split, translate, WORDS } from '../web/src/lib/language.ts';
import { stories, told } from '../web/src/lib/stories.ts';
import type { News } from './news.ts';
import { drawable, picture, type Cassette } from './picture.ts';
import { ARTIST_CARD, CANONICAL, DAY_CARD, FINDABLE, GROUP_CARD, RELEASE_CARD, SONG_CARD_OF } from './queries.ts';

export const SITE = 'https://indonesian-music-atlas.vercel.app';
const NAME = 'Indonesian Music Atlas';
/**
 * Search engines are only told about acts with this many records, next to songs, decades, genres and stories: about 1,700 pages.
 * Each new page they open can keep Neon awake for five minutes, and its free plan has 400 hours a month. All 90,000 would use that up.
 */
const KNOWN = 25;

/** What a shared link says. */
interface Card {
  title: string;
  text: string;
  tape?: Cassette; // without one, the picture is that of the opening page
  findable?: boolean; // by search engines
}
export interface Answer {
  status: number;
  type: string;
  body: string | Buffer;
  /** For how many seconds Vercel may keep it. A new deployment, such as after each load, starts without copies. */
  keep: number;
}
const MONTH = 2_592_000;

/** The pages without a name or number in their address. */
const fixed = (w: Words): Record<string, Card> => ({
  route: { title: w.connect, text: w.cards.connect },
  map: { title: w.map, text: w.cards.map, findable: true },
  stories: { title: w.stories, text: w.cards.stories, findable: true },
  duplicates: { title: w.duplicates, text: w.cards.duplicates },
  new: { title: w.newsTitle(), text: w.cards.news, findable: true },
  'on-this-day': { title: w.dayTitle(), text: w.cards.day, findable: true },
  about: { title: w.about, text: w.cards.about, findable: true },
  contact: { title: w.contact, text: w.cards.contact },
  'how-it-was-built': { title: w.built, text: w.cards.built, findable: true },
});
const FIXED = { en: fixed(WORDS.en), id: fixed(WORDS.id) };

const span = (first: number | null, last: number | null) =>
  first ? (first === last ? `${first}` : `${first}–${last}`) : '';

/** The card of a page, or nothing if there is no such page. Only asks the database when the address could exist. */
async function read(db: Pool, address: string): Promise<Card | undefined> {
  const { lang, path } = split(address),
    w = WORDS[lang];
  if (address === translate('/', lang)) return { title: '', text: w.site, findable: true };
  const [, page = '', a, b, all, ...rest] = path.split('/');
  if (rest.length) return undefined;
  const id = (text = '') => (/^[1-9]\d{0,9}$/.test(text) && Number(text) < 2 ** 31 ? Number(text) : 0);
  const row = async (sql: string, ...values: unknown[]) => (await db.query(sql, values)).rows[0];

  if (page === 'route' && b !== undefined) {
    if (!id(a) || !id(b) || (all !== undefined && all !== 'all')) return undefined;
    const [from, to] = (await db.query(CANONICAL, [[id(a), id(b)]])).rows;
    if (!to) return undefined;
    const title = w.routeTitle(from.name, to.name);
    return {
      title,
      text: w.cards.route(from.name, to.name),
      tape: { colour: 'orange', top: w.connect, title, line: w.cards.routeLine },
    };
  }
  if (b !== undefined) return undefined;
  if (a === undefined) return Object.hasOwn(FIXED[lang], page) ? FIXED[lang][page] : undefined;

  if (page === 'new') {
    const doc: News | undefined = /^20\d\d-(0[1-9]|1[0-2])$/.test(a)
      ? (await row('-- card of a month\nselect doc from news where month = $1', a))?.doc
      : undefined;
    if (!doc) return undefined;
    const records = w.records(doc.records.length);
    return {
      title: w.newsTitle(a),
      text: w.cards.month(records, w.acts(doc.acts.length)),
      tape: { colour: 'orange', top: w.cards.monthTop, title: w.month(a), line: records },
    };
  }
  if (page === 'on-this-day') {
    const found = isDay(a) && (await row(DAY_CARD, a));
    if (!found) return undefined;
    const records = w.records(found.records);
    return {
      title: w.dayTitle(a),
      text: w.cards.onDay(records, w.day(a), span(found.first, found.last)),
      tape: { colour: 'green', top: w.onThisDay, title: w.day(a), line: records },
    };
  }
  if (page === 'story') {
    const story = stories.find((s) => s.slug === a);
    if (!story) return undefined;
    const { title, summary } = told(story, lang);
    return {
      title,
      text: summary,
      tape: { colour: 'indigo', top: w.cards.storyTop, title, line: w.cards.storyLine },
      findable: true,
    };
  }
  if (page === 'artist' || page === 'map') {
    const act = id(a) && (await row(ARTIST_CARD, id(a)));
    if (!act) return undefined;
    const records = w.records(act.records),
      tape: Cassette = { colour: 'orange', top: span(act.first, act.last), title: act.name, line: records };
    if (page === 'map') return { title: w.mapTitle(act.name), text: w.cards.onMap(act.name), tape };
    return {
      title: act.name,
      text: w.actCard(act.name, records, act.first, act.last),
      tape,
      findable: act.records >= KNOWN && act.id === id(a),
    };
  }
  if (page === 'release') {
    const record = id(a) && (await row(RELEASE_CARD, id(a)));
    if (!record) return undefined;
    const by = record.by ? w.cards.byNames(some(record.by, 3, w)) : w.cards.byVarious;
    return {
      title: record.title,
      text: w.cards.record(by, record.year),
      tape: { colour: 'green', top: record.year ? `${record.year}` : w.cards.recordTop, title: record.title, line: by },
    };
  }
  if (page === 'song') {
    const song = /^[a-z0-9]{2,100}-[1-9]\d{0,9}$/.test(a) && (await row(SONG_CARD_OF, a));
    if (!song) return undefined;
    const acts = w.cards.recorded(w.acts(song.acts));
    return {
      title: song.title,
      text: w.cards.song(writers(song, w), acts),
      tape: {
        colour: 'indigo',
        top: song.first ? w.cards.since(song.first) : w.cards.songTop,
        title: song.title,
        line: acts,
      },
      findable: true,
    };
  }
  if (['era', 'genre', 'style', 'label', 'studio'].includes(page)) {
    let name = '';
    try {
      name = decodeURIComponent(a);
    } catch {
      return undefined;
    }
    const byId = page === 'era' || page === 'label' || page === 'studio';
    if (byId ? !id(a) && !(page === 'era' && a === 'unknown') : !name || name.length > 100 || name.includes('\0'))
      return undefined;
    const group = await row(GROUP_CARD(page), page, byId ? '' : name, byId ? id(a) : 0);
    if (!group.records) return undefined;
    const records = w.records(group.records),
      title = page === 'era' ? (id(a) ? w.decade(id(a)) : w.yearUnknown) : group.name;
    return {
      title,
      text: w.cards.group(records, page === 'studio', page === 'era' ? '' : w.years(group.first, group.last)),
      tape: {
        colour: 'green',
        top: page === 'era' ? w.cards.decadeTop : span(group.first, group.last),
        title,
        line: records,
      },
      findable: page === 'era' || page === 'genre',
    };
  }
  return undefined;
}

const oneSpelling = (path: string) => {
  try {
    return (
      path ===
      path
        .split('/')
        .map((part) => encodeURIComponent(decodeURIComponent(part)))
        .join('/')
    );
  } catch {
    return false;
  }
};
const plain = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Puts the card in the page, instead of the words of the opening page that are in web/index.html. */
export function dress(html: string, card: Card | undefined, path: string): string {
  const put = (page: string, name: string, value: string) =>
    page.replace(
      new RegExp(`(<meta\\s+(?:name|property)="${name}"\\s+content=")[^"]*`),
      (_, start: string) => start + plain(value),
    );
  const { lang, path: bare } = split(path);
  // In Indonesian, only the opening page: each page more is one more that a search engine can wake Neon with.
  const findable = card?.findable && (lang === 'en' || bare === '/');
  let page = put(html, 'robots', findable ? 'nofollow' : 'noindex, nofollow').replace(
    '<html lang="en"',
    `<html lang="${lang}"`,
  );
  if (bare !== '/') page = page.replace(/\s*<link rel="alternate"[^>]*>/g, ''); // those are about the opening page
  if (!card) return page;
  page = page.replace(/<title>[^<]*/, () => `<title>${plain([card.title, NAME].filter(Boolean).join(' · '))}`);
  page = put(put(put(page, 'description', card.text), 'og:title', card.title || NAME), 'og:description', card.text);
  if (!card.tape || !drawable(card.tape.title)) return page;
  page = put(page, 'og:image', `${SITE}/picture${path}.png`);
  return put(page, 'og:image:alt', WORDS[lang].tapeAlt(card.tape.title));
}

/** Every address that isn't a file or the API. html: the built web/index.html. */
export function buildPages(db: Pool, html: string) {
  /** Neon needs a moment to wake up. A visitor shouldn't wait long for a title, because the page shows its own when it's there. */
  const inTime = <T>(work: Promise<T>) => {
    let timer: NodeJS.Timeout;
    const late = new Promise<never>((_, no) => {
      timer = setTimeout(() => no(new Error('The database is too slow')), 3000);
    });
    return Promise.race([work, late]).finally(() => clearTimeout(timer));
  };
  const page = (status: number, body: string, keep: number): Answer => ({
    status,
    type: 'text/html; charset=utf-8',
    body,
    keep,
  });

  return async function answer(url: string): Promise<Answer> {
    const [path = '', query] = url.split('?', 2);
    // Extra words, such as ?fbclid=..., would make endless addresses. They get the page, but no query and no picture.
    const plainAddress = query === undefined;
    // A name can be written in many ways too, such as %50op for Pop. Only the way the pages write it has a picture.
    const drawing = path.match(/^\/picture(\/.+)\.png$/)?.[1];
    try {
      if (path === '/sitemap.xml' && plainAddress) {
        const { rows } = await inTime(db.query<{ page: string; name: string }>(FINDABLE, [KNOWN]));
        const paths = [
          '/',
          translate('/', 'id'),
          ...Object.entries(FIXED.en).flatMap(([p, card]) => (card.findable ? `/${p}` : [])),
          ...stories.map((s) => `/story/${s.slug}`),
          ...rows.map((r) => `/${r.page}/${encodeURIComponent(r.name)}`),
        ];
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
          .map((p) => `<url><loc>${plain(SITE + p)}</loc></url>`)
          .join('\n')}\n</urlset>\n`;
        return { status: 200, type: 'application/xml; charset=utf-8', body, keep: MONTH };
      }
      if (drawing) {
        const tape = plainAddress && oneSpelling(drawing) ? (await inTime(read(db, drawing)))?.tape : undefined;
        if (!tape || !drawable(tape.title)) return { status: 404, type: 'text/plain', body: 'No picture', keep: 3600 };
        return { status: 200, type: 'image/png', body: await picture(tape), keep: MONTH };
      }
      if (!plainAddress) return page(200, dress(html, undefined, path), 0);
      const card = await inTime(read(db, path));
      return page(card ? 200 : 404, dress(html, card, path), card ? MONTH : 3600);
    } catch (err) {
      console.error(err);
      if (drawing || path === '/sitemap.xml') return { status: 503, type: 'text/plain', body: 'Not now', keep: 0 };
      return page(200, html, 0); // the page may still work, only its link has no title of its own
    }
  };
}
