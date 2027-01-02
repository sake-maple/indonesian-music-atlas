// What is new since the data before: records, acts, and names that share a record for the first time.
import { shareSong } from './route.ts';

/** Small scenes that put everything they make on Discogs, with a full date. They would fill any short list, and their titles are often not for the top of a page. */
const LOUD = ['Goregrind', 'Pornogrind', 'Grindcore', 'Noisecore', 'Noise', 'Harsh Noise Wall'];

export const isLoud = (styles: string[]) => styles.some((s) => LOUD.includes(s));

/** tracks: the songs a credit is for. Null means the whole record. */
export interface Credit {
  artistId: number;
  name: string;
  kind: 'main' | 'track' | 'credit';
  role: string | null;
  tracks: string | null;
}
/** An album, with the credits of all its versions. various: a compilation. styles: of all its versions, only needed for new ones. */
export interface Album {
  id: number;
  title: string;
  year: number | null;
  various: boolean;
  styles?: string[];
  credits: Credit[];
}
/** kind: by an act that is new too, by one that was here already, or a compilation. loud: noise, goregrind and such, which the page shows only when asked for everything. */
export interface NewRecord {
  id: number;
  title: string;
  year: number | null;
  by: string;
  kind: 'new' | 'known' | 'various';
  loud?: true;
}
/** act: who the record is by. other: who is on it, and how. between: the acts on the shortest way before, or null if there was none. */
export interface NewPair {
  act: { id: number; name: string };
  other: { id: number; name: string };
  between: number | null;
  record: { id: number; title: string; year: number | null };
  main: boolean;
  track: boolean;
  roles: string[];
}
/** pairs: a few of pairCount. editions: records that were here already and got another version. An act is loud when all its new records are. */
export interface News {
  month: string;
  records: NewRecord[];
  acts: { id: number; name: string; year: number | null; loud?: true }[];
  pairs: NewPair[];
  pairCount: number;
  editions: number;
}
/** before: the records in last month's data. same: pairs of profiles that are, or may be, one person. */
interface Input {
  month: string;
  before: Album[];
  fresh: Album[];
  members: { bandId: number; memberId: number }[];
  same: [number, number][];
  editions: number;
}

const SHOWN = 6;
const UNCONNECTED = 1; // of those, at most this many: mostly small acts that few people know

/** Who is on a record. songs: null when somebody is on all of it, or it is theirs. */
type Cast = Map<number, { songs: string[] | null }>;
function cast(credits: Credit[]): Cast {
  const found: Cast = new Map();
  for (const c of credits) {
    const known = found.get(c.artistId);
    if (c.kind === 'main' || c.tracks === null) found.set(c.artistId, { songs: null });
    else if (!known) found.set(c.artistId, { songs: [c.tracks] });
    else known.songs?.push(c.tracks);
  }
  return found;
}

/** How many records or bands are between one act and everybody else. As in Connect, two guests on different songs of a record don't meet on it. */
function distances(from: number, casts: Cast[], on: Map<number, number[]>): Map<number, number> {
  const seen = new Map([[from, 0]]),
    done = new Set<number>(); // everybody on these has been reached
  let edge = [from];
  for (let steps = 1; edge.length; steps++) {
    const next: number[] = [];
    for (const person of edge)
      for (const place of on.get(person) ?? []) {
        if (done.has(place)) continue;
        const { songs } = casts[place]!.get(person)!;
        if (!songs) done.add(place);
        for (const [other, { songs: theirs }] of casts[place]!) {
          if (seen.has(other)) continue;
          if (songs && theirs && !songs.some((s) => theirs.some((t) => shareSong(s, t)))) continue;
          seen.set(other, steps);
          next.push(other);
        }
      }
    edge = next;
  }
  return seen;
}

export function findNews({ month, before, fresh, members, same, editions }: Input): News {
  const known = new Set(before.flatMap((a) => a.credits.map((c) => c.artistId)));
  // Compilations connect people who never met, so they are left out of the connections, as in Connect.
  const casts = before.filter((a) => !a.various).map((a) => cast(a.credits));
  const records = new Map<number, number>();
  for (const c of casts) for (const id of c.keys()) records.set(id, (records.get(id) ?? 0) + 1);
  for (const m of members)
    if (known.has(m.bandId) && known.has(m.memberId))
      casts.push(
        new Map([
          [m.bandId, { songs: null }],
          [m.memberId, { songs: null }],
        ]),
      );
  const on = new Map<number, number[]>();
  for (const [place, c] of casts.entries())
    for (const id of c.keys()) {
      const places = on.get(id);
      if (places) places.push(place);
      else on.set(id, [place]);
    }
  const one = new Set(same.flatMap(([a, b]) => [`${a}-${b}`, `${b}-${a}`]));

  const acts = new Map<number, News['acts'][number]>(),
    pairs = new Map<string, NewPair>(),
    calm = new Set<NewPair>(),
    ways = new Map<number, Map<number, number>>();
  const list = fresh.map((album): NewRecord => {
    const { id, title, year, various } = album,
      loud = isLoud(album.styles ?? []) ? { loud: true as const } : {},
      mains = new Map(album.credits.filter((c) => c.kind === 'main').map((c) => [c.artistId, c.name]));
    if (various || !mains.size) return { id, title, year, by: 'Various artists', kind: 'various', ...loud };
    for (const [act, name] of mains) {
      if (!known.has(act)) {
        const so = acts.get(act),
          first = so?.year;
        acts.set(act, {
          id: act,
          name,
          year: first && year ? Math.min(first, year) : (first ?? year),
          ...(so && !so.loud ? {} : loud),
        });
      }
      if (!on.has(act)) continue;
      for (const other of new Set(album.credits.map((c) => c.artistId))) {
        const pair = [act, other].sort((a, b) => a - b).join('-');
        if (other === act || !on.has(other) || pairs.has(pair) || one.has(pair)) continue;
        if (!ways.has(act)) ways.set(act, distances(act, casts, on));
        const steps = ways.get(act)!.get(other);
        if (steps === 1) continue;
        const theirs = album.credits.filter((c) => c.artistId === other);
        const found: NewPair = {
          act: { id: act, name },
          other: { id: other, name: theirs[0]!.name },
          between: steps ? steps - 1 : null,
          record: { id, title, year },
          main: mains.has(other),
          track: theirs.some((c) => c.kind === 'track'),
          roles: [...new Set(theirs.flatMap((c) => c.role ?? []))],
        };
        pairs.set(pair, found);
        if (!loud.loud) calm.add(found);
      }
    }
    const kind = [...mains.keys()].some((act) => !known.has(act)) ? 'new' : 'known';
    return { id, title, year, by: [...mains.values()].join(', '), kind, ...loud };
  });

  // The ones to show: the names on the most records, and each name and record once. First a few that were far apart.
  // Loud records only when there is nothing else.
  const size = (p: NewPair) => Math.min(records.get(p.act.id) ?? 0, records.get(p.other.id) ?? 0);
  const sorted = [...(calm.size ? calm : pairs.values())].sort(
    (a, b) => size(b) - size(a) || a.record.id - b.record.id,
  );
  const used = new Set<string>(),
    shown: NewPair[] = [];
  const take = (from: NewPair[], most: number) => {
    for (const p of from) {
      const parts = [`a${p.act.id}`, `a${p.other.id}`, `r${p.record.id}`];
      if (most <= 0) return;
      if (parts.some((x) => used.has(x))) continue;
      for (const x of parts) used.add(x);
      shown.push(p);
      most--;
    }
  };
  take(
    sorted.filter((p) => p.between === null),
    UNCONNECTED,
  );
  take(
    sorted.filter((p) => (p.between ?? 0) > 1),
    2,
  );
  take(
    sorted.filter((p) => p.between !== null),
    SHOWN - shown.length,
  );
  return {
    month,
    records: list.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title, 'en')),
    acts: [...acts.values()].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.name.localeCompare(b.name, 'en')),
    pairs: shown,
    pairCount: pairs.size,
    editions,
  };
}

/** Music that came out in the month's own year or the one before. The rest is older, and only new on Discogs. */
export const isRecent = (year: number | null, month: string) => !!year && year >= Number(month.slice(0, 4)) - 1;

/** What the opening page tells of it: the counts, and a record from each of the latest decades, no loud ones. */
export interface Teaser {
  month: string;
  records: number;
  acts: number;
  recent: number;
  tapes: { id: number; title: string; year: number }[];
}
export function tease({ month, records, acts }: News): Teaser {
  const tapes = new Map<number, Teaser['tapes'][number]>();
  const named = records.filter((r) => r.kind !== 'various' && !r.loud);
  for (const { id, title, year } of [...named.filter((r) => r.kind === 'known'), ...named])
    if (year && !tapes.has(Math.floor(year / 10))) tapes.set(Math.floor(year / 10), { id, title, year });
  return {
    month,
    records: records.length,
    acts: acts.length,
    recent: records.filter((r) => isRecent(r.year, month)).length,
    tapes: [...tapes.values()].sort((a, b) => b.year - a.year).slice(0, 5),
  };
}
