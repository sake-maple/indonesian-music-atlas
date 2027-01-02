// The site's pages as others see them before opening one: the title, words and picture of a shared link, and the list for search engines.
// The page itself is the same file for every address. web/src/state/address.ts reads the address again and fills it.
import type { Pool } from 'pg';
import { some, writers } from '../web/src/lib/credits.ts';
import { dayName, dayTitle, isDay } from '../web/src/lib/day.ts';
import { split, translate, WORDS } from '../web/src/lib/language.ts';
import { stories } from '../web/src/lib/stories.ts';
import { count, monthName, newsTitle } from '../web/src/lib/words.ts';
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

const FIXED: Record<string, Card> = {
  route: { title: 'Connect', text: 'Pick two names and see the records and people between them.' },
  map: {
    title: 'Whole map',
    text: 'Every act in Indonesian music at once. Find anyone, and see who they are linked to.',
  },
  stories: { title: 'Stories', text: 'Short tales of who worked with whom, each with a chart.' },
  duplicates: { title: 'Possible duplicates', text: 'Profiles on Discogs that may be one person.' },
  new: {
    title: newsTitle(),
    text: 'Which records, acts and connections the latest Discogs data brought to the atlas.',
  },
  'on-this-day': { title: dayTitle(), text: 'Indonesian records that came out on today’s date, in other years.' },
  about: { title: 'About', text: 'What the atlas is, where its credits come from, and who made it.' },
  'how-it-was-built': {
    title: 'How it was built',
    text: 'Watch a real route search, round by round, and read which problems were worth solving.',
  },
};
for (const [page, card] of Object.entries(FIXED)) card.findable = page !== 'duplicates' && page !== 'route';

const span = (first: number | null, last: number | null) =>
  first ? (first === last ? `${first}` : `${first}–${last}`) : '';
const between = (first: number | null, last: number | null) =>
  first ? (first === last ? ` from ${first}` : ` from ${first} to ${last}`) : '';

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
    return {
      title: `${from.name} to ${to.name}`,
      text: `Which records and people connect ${from.name} and ${to.name}? The atlas looks for the shortest route.`,
      tape: {
        colour: 'orange',
        top: 'Connect',
        title: `${from.name} to ${to.name}`,
        line: 'Which records are between them?',
      },
    };
  }
  if (b !== undefined) return undefined;
  if (a === undefined) return Object.hasOwn(FIXED, page) ? FIXED[page] : undefined;

  if (page === 'new') {
    const doc: News | undefined = /^20\d\d-(0[1-9]|1[0-2])$/.test(a)
      ? (await row('select doc from news where month = $1', a))?.doc
      : undefined;
    if (!doc) return undefined;
    const records = count(doc.records.length, 'record'),
      title = newsTitle(a);
    return {
      title,
      text: `${records} and ${count(doc.acts.length, 'act')} joined the atlas. See who they are, and who met for the first time.`,
      tape: { colour: 'orange', top: 'New', title: monthName(a), line: records },
    };
  }
  if (page === 'on-this-day') {
    const found = isDay(a) && (await row(DAY_CARD, a));
    if (!found) return undefined;
    const records = count(found.records, 'record');
    return {
      title: dayTitle(a),
      text: `${records} in the atlas came out on ${dayName(a)}${span(found.first, found.last) && ` (${span(found.first, found.last)})`}.`,
      tape: { colour: 'green', top: 'On this day', title: dayName(a), line: records },
    };
  }
  if (page === 'story') {
    const story = stories.find((s) => s.slug === a);
    return (
      story && {
        title: story.title,
        text: story.summary,
        tape: { colour: 'indigo', top: 'A story', title: story.title, line: 'Who worked with whom' },
        findable: true,
      }
    );
  }
  if (page === 'artist' || page === 'map') {
    const act = id(a) && (await row(ARTIST_CARD, id(a)));
    if (!act) return undefined;
    const records = (page === 'map' ? WORDS.en : w).records(act.records),
      tape: Cassette = { colour: 'orange', top: span(act.first, act.last), title: act.name, line: records };
    if (page === 'map')
      return {
        title: `${act.name} on the map`,
        text: `See who ${act.name} is linked to, among every act in the atlas.`,
        tape,
      };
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
    const by = record.by ? `By ${some(record.by, 3)}` : 'By various artists';
    return {
      title: record.title,
      text: `${by}${record.year ? `, ${record.year}` : ''}. See who did what on it, and where else they turn up.`,
      tape: { colour: 'green', top: record.year ? `${record.year}` : 'Record', title: record.title, line: by },
    };
  }
  if (page === 'song') {
    const song = /^[a-z0-9]{2,100}-[1-9]\d{0,9}$/.test(a) && (await row(SONG_CARD_OF, a));
    if (!song) return undefined;
    const acts = `${count(song.acts, 'act')} recorded it`;
    return {
      title: song.title,
      text: `Written by ${writers(song)}. ${acts}. See who, and when.`,
      tape: { colour: 'indigo', top: song.first ? `Since ${song.first}` : 'Song', title: song.title, line: acts },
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
    const records = count(group.records, 'record');
    return {
      title: group.name,
      text: `${records}${page === 'studio' ? ' recorded here' : ''}${page === 'era' ? '' : between(group.first, group.last)}, and the acts who made them.`,
      tape: {
        colour: 'green',
        top: page === 'era' ? 'Decade' : span(group.first, group.last),
        title: group.name,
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
  // In Indonesian, only the opening page for now: each act page more is one more that a search engine can wake Neon with.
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
          ...Object.keys(FIXED).flatMap((p) => (FIXED[p]!.findable ? `/${p}` : [])),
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
