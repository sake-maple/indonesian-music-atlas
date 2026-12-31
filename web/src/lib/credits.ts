// Turns credits into words.
import type { Credit, Hit, Link, ReleaseDetail, SongCard } from './api.ts';
import { count } from './words.ts';

// Discogs' roles in plain words: what somebody added, and what they did. "Composed By" becomes "with music by" and "wrote music on".
// Only the common ones, because there are hundreds. The rest keep Discogs' words.
const PLAIN: [RegExp, string, string][] = [
  [/^(composed|music)[ -]by$/i, 'music', 'wrote music'],
  [/^(written[ -]by|songwriter)$/i, 'songwriting', 'wrote songs'],
  [/^(lyrics|words)[ -]by$/i, 'lyrics', 'wrote lyrics'],
  [/^arranged by$/i, 'arrangements', 'arranged songs'],
  [/^producer$/i, 'production', 'was a producer'],
  [/^co-?producer$/i, 'co-production', 'was a co-producer'],
  [/^executive[ -]producer$/i, 'executive production', 'was executive producer'],
  [/^mixed by$/i, 'mixing', 'did the mixing'],
  [/^mastered by$/i, 'mastering', 'did the mastering'],
  [/^recorded by$/i, 'recording', 'did the recording'],
  [/^engineer$/i, 'engineering', 'was an engineer'],
  [/^programmed by$/i, 'programming', 'did the programming'],
  [/^remix$/i, 'remixing', 'remixed songs'],
  [/^music director$/i, 'musical direction', 'was music director'],
  [/^photography( by)?$/i, 'photography', 'took photos'],
  [/^(artwork( by)?|cover|illustration)$/i, 'artwork', 'made artwork'],
  [/^(design|graphic design|layout)$/i, 'design', 'worked on the design'],
  [/^liner notes$/i, 'liner notes', 'wrote the liner notes'],
  [/^(featuring|guest)$/i, 'a guest spot', 'was a guest'],
  [/^accompanied by$/i, 'accompaniment', 'accompanied'],
  [/^(voice|vocals|lead vocals)$/i, '$&', 'sang'],
  [/^(backing|harmony) vocals$/i, '$&', 'sang $&'],
  [/^drum$/i, 'drums', 'played drums'],
  [/^leader$/i, 'bandleading', 'led the band'],
  [/^band$/i, 'band performance', 'was the band'],
  [/^musician$/i, 'playing', 'played'],
  [/^created by$/i, 'creative work', 'did creative work'],
  [/^other$/i, 'other work', 'did other work'],
  [
    /^((electric|acoustic|lead|rhythm|bass|classical|slide|tenor|alto|soprano|baritone|grand|hammond) )*(guitar|drums|bass|keyboards?|piano|organ|percussion|synth(esizer)?|violin|viola|cello|strings|flute|trumpet|trombone|saxophone|clarinet|oboe|harmonica|accordion|mandolin|ukulele|banjo|tambourine|congas|melodica|gamelan|suling|kendang|angklung|sitar)$/i,
    '$&',
    'played $&',
  ],
  [/^(\w+)ed by$/i, '$1ing', 'did the $1ing'], // edited, remastered, supervised
];
/** "Vocals", and for the rest of a sentence "vocals" and "sang". */
function plain(role: string): { thing: string; did?: string } {
  const [test, thing, did] = PLAIN.find(([pattern]) => pattern.test(role)) ?? [];
  return test
    ? { thing: role.replace(test, thing!).toLowerCase(), did: role.replace(test, did!).toLowerCase() }
    : { thing: role.replace(/ by$/i, '').replace(/\b[A-Z][a-z]+/g, (word) => word.toLowerCase()) }; // not "A&R"
}
/** A list as a line of text, without repeats. */
const line = (list: string[]) => {
  const text = [...new Set(list)].join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const and = (list: string[]) => (list.length < 2 ? list.join() : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
export const some = (list: string[], max: number) =>
  list.length <= max + 1 ? list.join(', ') : `${list.slice(0, max).join(', ')} and ${list.length - max} more`;

/** Goes between two stops of a route, which can run from the artist to the record or back: "Ade Paloh | sang on | Centralismo | released by | Sore". */
export function hop(l: Link | null, fromArtist: boolean): string {
  if (!l) return fromArtist ? 'is or was a member of' : 'has or had as a member'; // Discogs doesn't say when
  if (l.main) return fromArtist ? 'released' : 'released by';
  const named = l.roles.filter((r) => r !== 'Performer'),
    telling = named.filter((r) => !/^(featuring|guest|musician)$/i.test(r)),
    known = telling.length ? telling : named;
  if (known.length) {
    const words = known.map(plain),
      things = [...new Set(words.map((w) => w.thing))],
      strange = words.filter((w) => !w.did).map((w) => w.thing);
    if (!fromArtist) return `with ${things.length > 4 ? some(things, 3) : and(things)} by`;
    const did = [...new Set(words.flatMap((w) => w.did ?? []))],
      played = did.filter((d) => d.startsWith('played ')).map((d) => d.slice(7));
    const doings = [
      ...did.filter((d) => !d.startsWith('played ')),
      ...(played.length ? [`played ${and(played)}`] : []),
      ...(strange.length ? [`is credited with ${and(strange)}`] : []),
    ];
    return `${doings.length > 3 ? `${doings.slice(0, 3).join(', ')} and more` : doings.length > 1 && played.length > 1 ? `${doings.slice(0, -1).join(', ')}, and ${doings.at(-1)}` : and(doings)} on`;
  }
  if (l.track || l.roles.length) return fromArtist ? 'performed on' : 'with a performance by';
  return fromArtist ? 'worked on' : 'with work by';
}

/** What tells one search result from another with the same name: "act · 178 records · 1977–2021", and "by Chrisye" under a record. */
export const facts = (h: Hit) =>
  [
    h.kind,
    h.records && count(h.records, 'record'),
    h.acts && count(h.acts, 'act'),
    h.year && (h.lastYear && h.lastYear !== h.year ? `${h.year}–${h.lastYear}` : h.year),
  ]
    .filter(Boolean)
    .join(' · ');
export const aside = (h: Hit) => (h.spelling ? `also “${h.spelling}”` : h.by?.length ? `by ${some(h.by, 2)}` : '');

/** "Gesang", "Titiek Puspa and Idris Sardi", or "Iskandar or Ismail Marzuki" when records disagree. */
export const writers = (s: Pick<SongCard, 'writers' | 'either'>) =>
  s.either ? s.writers.map((w) => w.name).join(' or ') : and(s.writers.map((w) => w.name));

/** Searches, not links to one album: Discogs has no listening links. A title like "Ketabo / Ampar Ampar Pisang" is two songs, and "=" starts a translation, so only the first part counts. */
export function listen(artist: string, title = ''): { name: string; url: string }[] {
  const words = encodeURIComponent(`${artist} ${title.split(/ [/=•] /)[0]}`.replaceAll('/', ' ').trim());
  return [
    { name: 'Spotify', url: `https://open.spotify.com/search/${words}` },
    { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${words}` },
  ];
}

const SINGS = /^(?!backing|harmony).*\b(vocals?|voice|vocalese|rap)$/i,
  WRITES = /^(composed|written|lyrics|music|words)[ -]by$|^songwriter$/i;
/** The songs of a record, each with its own artist if it has one, who sings it and who writes it. A credit goes with a song only when it's clear which one is meant. */
export function songs({ songs: list, credits }: Pick<ReleaseDetail, 'songs' | 'credits'>) {
  const short = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/^0+(?=\d)/, ''); // "05" is 5
  const names = list.map(([position, title]) => short(position || title)),
    numbered = list.some(([position]) => position);
  const at = (s: string) => {
    const i = names.indexOf(short(s));
    return i === names.lastIndexOf(short(s)) ? i : -1;
  }; // two discs can both have a song 1
  const rows = list.map(([position, title]) => ({
    position,
    title,
    heading: numbered && !position,
    by: [] as Credit[],
    sings: [] as Credit[],
    writes: [] as Credit[],
  }));
  for (const c of credits) {
    if (!c.tracks) continue;
    const column =
      c.kind === 'track' ? 'by' : SINGS.test(c.role ?? '') ? 'sings' : WRITES.test(c.role ?? '') ? 'writes' : null;
    if (!column) continue;
    const meant = at(c.tracks) >= 0 ? [c.tracks] : c.tracks.split(/\s*[,&]\s*/); // a title can have a comma too
    for (const part of meant) {
      const [from, to = from] = at(part) >= 0 ? [part] : part.split(/\s+to\s+|\s*[-–—]\s*/); // "A1 to A5"
      const first = at(from!),
        last = at(to!);
      if (first >= 0)
        for (const row of rows.slice(first, last + 1))
          if (!row.heading && !row[column].some((o) => (o.artistId ?? o.name) === (c.artistId ?? c.name)))
            row[column].push(c);
    }
  }
  for (const row of rows) if (row.by.length || row.sings.length || row.writes.length) row.heading = false;
  return rows;
}

/** One line per person: their roles without repeats. */
export function roles(credits: Credit[]): string {
  const tracks = [...new Set(credits.filter((c) => c.kind === 'track').map((c) => c.tracks))];
  const others = credits
    .filter((c) => c.kind === 'credit')
    .map((c) => (c.role ? plain(c.role).thing + (c.roleDetail ? ` (${c.roleDetail})` : '') : 'role unknown'));
  return line([
    ...(credits.some((c) => c.kind === 'main') ? ['main artist'] : []),
    ...(tracks.length > 3 ? ['several tracks'] : tracks.map((t) => `track ${t}`)),
    ...others,
  ]);
}

/** The most somebody did on a record: it is theirs, they have a song on it, or they are only credited. */
export const PARTS = { main: 'Main artist', track: 'Track artist', credit: 'Credited' };
export type Part = keyof typeof PARTS;
export const part = (credits: Pick<Credit, 'kind'>[]): Part =>
  (Object.keys(PARTS) as Part[]).find((p) => credits.some((c) => c.kind === p)) ?? 'credit';

/** What somebody did on a record, from its link on the map. most: how much of it to say. */
export const linkRoles = (l: Link, most = Infinity) => {
  const all = [...(l.main ? ['main artist'] : []), ...new Set(l.roles.map((r) => plain(r).thing))];
  return line(all.length ? all.slice(0, most) : [l.track ? 'track artist' : 'role unknown']);
};

/** Somebody on a record who may be, or is, somebody else on it. The one further down the page says so. */
export interface Twin {
  id: number;
  name: string;
  alias: boolean;
}
export function twins(pairs: ReleaseDetail['sameAs'], order: { id: number; name: string }[]): Map<number, Twin> {
  const place = new Map(order.map((p, i) => [p.id, i])),
    found = new Map<number, Twin>();
  for (const { a, b, alias } of pairs) {
    const x = place.get(a),
      y = place.get(b);
    if (x === undefined || y === undefined) continue;
    const [first, later] = x < y ? [order[x]!, order[y]!] : [order[y]!, order[x]!];
    if (!found.has(later.id)) found.set(later.id, { ...first, alias });
  }
  return found;
}

/** What to call a version: "On this 1977 cassette". */
export function medium(formats: string[]): string {
  const first = formats[0]?.split(',')[0] ?? '';
  return (
    (
      {
        Cassette: 'cassette',
        CD: 'CD',
        CDr: 'CDr',
        Vinyl: 'vinyl',
        Shellac: 'shellac',
        File: 'digital release',
        DVD: 'DVD',
      } as Record<string, string>
    )[first] ?? 'release'
  );
}

/** Every version of a record by year, the ones without a year last, and who is only credited from that year on. */
export interface Edition {
  year: number | null;
  versions: Pick<ReleaseDetail, 'id' | 'country' | 'formats'>[];
  people: { id: number; name: string; link: Link }[];
}
export function editions(
  release: Pick<ReleaseDetail, 'id' | 'year' | 'country' | 'formats' | 'versions'>,
  people: Edition['people'],
): Edition[] {
  const byYear = new Map<number | null, Edition>();
  const at = (year: number | null) => {
    if (!byYear.has(year)) byYear.set(year, { year, versions: [], people: [] });
    return byYear.get(year)!;
  };
  for (const v of [release, ...release.versions]) at(v.year).versions.push(v);
  for (const p of people) if (p.link.edition) at(p.link.edition).people.push(p);
  return [...byYear.values()].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999));
}
