// Connect: the shortest route between two artists, without a graph database.
import type { Pool } from 'pg';
import { NEXT, STEPS } from './queries.ts';

interface Stop {
  type: string;
  id: number;
  name: string;
  year: number | null;
  nextVerified: boolean | null;
}

/** Whether two lists of songs, as written on Discogs, have one in common: "A1, B2 to B4" and "B3" do. A position such as "1-3" is song 3 of disc 1. */
export function shareSong(a: string, b: string): boolean {
  const spans = (text: string) =>
    text.split(/[,;&]/).map((part) => {
      const range = /^(\S{1,8}) to (\S{1,8})$/i.exec(part.trim()) ?? /^([a-z]\d+) ?- ?([a-z]\d+)$/i.exec(part.trim());
      return range ? ([range[1]!, range[2]!] as const) : ([part.trim(), part.trim()] as const);
    });
  const others = spans(b);
  return spans(a).some(([from, to]) =>
    others.some(([start, end]) => ORDER.compare(from, end) <= 0 && ORDER.compare(start, to) <= 0),
  );
}
const ORDER = new Intl.Collator('en', { numeric: true });

interface Way {
  from: string;
  release: number;
  main: boolean;
  verified: boolean;
} // release 0 is a place in a band. main: it leads to the record's main artist
interface Side {
  seen: Map<string, { depth: number; ways: Way[] }>;
  edge: string[];
  depth: number;
}
const number = (stop: string) => parseInt(stop.slice(1), 10);
/** Only a record's main artist links two of its guests. Its designer doesn't. */
const mayReturn = (release: number) => (w: Way) => !w.release || w.release !== release || w.main;

/** Every way back from a stop to the end of its side, the best first: verified links, then a shared record over a shared band. */
function* back(side: Side, stop: string, used = 0): Generator<Way[]> {
  const ways = side.seen.get(stop)!.ways;
  if (!ways.length) yield [];
  for (const way of ways
    .filter((w) => stop[0] === 'r' || mayReturn(used)(w))
    .sort(
      (a, b) =>
        Number(b.verified) - Number(a.verified) ||
        Number(!!b.release) - Number(!!a.release) ||
        number(a.from) - number(b.from),
    )) {
    for (const rest of back(side, way.from, way.release)) yield [way, ...rest];
  }
}

/** The first way through this stop from end to end that visits nobody twice. */
function through(sides: Side[], stop: string): [Way[], Way[]] | undefined {
  let tries = 500; // two busy stops can have far more ways than are worth trying
  for (const start of back(sides[0]!, stop))
    for (const end of back(sides[1]!, stop, start[0]?.release)) {
      const stops = [...start, ...end].map((w) => w.from).concat(stop),
        artists = stops.filter((s) => s[0] === 'a');
      if (new Set(artists).size === artists.length) return [start, end];
      if (!--tries) return undefined;
    }
  return undefined;
}

/**
 * The shortest route between two artists, through original credits if it can. Searches from both ends, always the smaller side, until the two meet.
 * Stops are "a12" for an artist, "r34" for a release, or "r34/B1, B2" for a release reached by someone who is only on those songs.
 * From there it only leads to people who share a song or are on the whole record.
 */
export async function findRoute(
  db: Pool,
  from: number,
  to: number,
  skipCompilations: boolean,
  originals = true,
): Promise<Stop[]> {
  const sides = [from, to].map((end): Side => ({
    seen: new Map([[`a${end}`, { depth: 0, ways: [] }]]),
    edge: [`a${end}`],
    depth: 0,
  }));
  let middle = `a${from}`,
    found: [Way[], Way[]] | undefined = from === to ? [[], []] : undefined;
  while (!found) {
    const [near, far] =
      sides[0]!.edge.length <= sides[1]!.edge.length ? [sides[0]!, sides[1]!] : [sides[1]!, sides[0]!];
    const artists = new Set(near.edge.filter((s) => s[0] === 'a').map(number)),
      releases = new Map<number, string[]>(),
      next = new Map<string, Way[]>();
    for (const s of near.edge) if (s[0] === 'r') releases.set(number(s), [...(releases.get(number(s)) ?? []), s]);
    const reach = (stop: string, way: Way) => {
      if (!near.seen.has(stop)) next.set(stop, [...(next.get(stop) ?? []), way]);
    };
    const { rows } = await db.query<{
      artist: number;
      release: number | null;
      member: number | null;
      verified: boolean;
      main: boolean;
      songs: string | null;
    }>(NEXT, [[...artists], [...releases.keys()], skipCompilations, originals]);
    for (const { artist, release, member, verified, main, songs } of rows) {
      const stop = `a${artist}`;
      if (!release) {
        reach(`a${member}`, { from: stop, release: 0, main: false, verified });
        continue;
      }
      const ways = near.seen.get(stop)?.ways;
      if (artists.has(artist) && (!ways!.length || ways!.some(mayReturn(release))))
        reach(`r${release}${songs ? `/${songs}` : ''}`, { from: stop, release, main: false, verified });
      for (const s of releases.get(release) ?? [])
        if (!songs || !s.includes('/') || shareSong(songs, s.slice(s.indexOf('/') + 1)))
          reach(stop, { from: s, release, main, verified });
    }
    near.depth++;
    near.edge = [...next.keys()];
    if (!near.edge.length) return originals ? findRoute(db, from, to, skipCompilations, false) : [];
    for (const [stop, ways] of next) near.seen.set(stop, { depth: near.depth, ways });
    for (middle of near.edge
      .filter((s) => s[0] === 'a' && far.seen.has(s))
      .sort((a, b) => far.seen.get(a)!.depth - far.seen.get(b)!.depth || number(a) - number(b))) {
      found = through(sides, middle);
      if (found) break;
    }
  }
  const [start, end] = found;
  const signed = (stop: string) => (stop[0] === 'a' ? 1 : -1) * number(stop);
  const ids = [...start.map((w) => signed(w.from)).reverse(), signed(middle), ...end.map((w) => signed(w.from))];
  const verified = [...start.map((w) => w.verified).reverse(), ...end.map((w) => w.verified)];
  return (await db.query(STEPS, [ids])).rows.map((s, i) => ({ ...s, nextVerified: verified[i] ?? null }));
}
