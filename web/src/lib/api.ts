// What the API answers, and the one function that asks it.
import type { News, Teaser } from '../../../src/news.ts';
import type { Song } from '../../../src/songs.ts';

export interface Album {
  id: number;
  title: string;
  year: number | null;
  versions: number[];
}
/** links counts the whole atlas, not just the part on the map. */
export interface Artist {
  id: number;
  name: string;
  type: 'band' | 'act' | 'person';
  links: number;
}
/** edition: the year of a later version, such as a reissue, when no earlier one credits the artist. */
export interface Link {
  artistId: number;
  albumId: number;
  main: boolean;
  track: boolean;
  roles: string[];
  verified: boolean;
  edition: number | null;
  creditedAs?: string | null; // only in a story: the alias this credit is under
}
export interface MapData {
  albums: Album[];
  artists: Artist[];
  links: Link[];
  members: { bandId: number; memberId: number }[];
  near?: [number, number][];
}
export interface Named {
  id: number;
  name: string;
}
/** A song in a list. acts: how many recorded it. */
export interface SongCard {
  id: string;
  title: string;
  writers: Named[];
  either: boolean;
  acts: number;
}
export type SongDetail = Song & { more: SongCard[] };
/** months: every month with news, the latest first. */
export type MonthNews = News & { months: string[] };
export interface DayRecord {
  id: number;
  title: string;
  year: number;
  various: boolean;
  by: string[];
}
/** What came out on a day of the year, such as 01-02, from old to new. picks: a few of them for the opening page. */
export interface Day {
  day: string;
  records: DayRecord[];
  picks: number[];
}
/** What "Surprise me" picks from. */
export interface Surprises {
  artist: number[];
  release: number[];
  song: string[];
}
export interface Start {
  songs: SongCard[];
  month: string | null;
  news: Teaser | null; // null until there is a month to compare with
  decades: { decade: number | null; records: number }[];
  genres: string[];
  starts: (Named & { decade: number })[];
}
/** listed: a label's or studio's records, or elsewhere the ones without a main artist. The lists can be shorter than their counts. */
export interface Group {
  name: string;
  records: number;
  actCount: number;
  acts: (Named & { records: number })[];
  listedCount: number;
  listed: { id: number; title: string; year: number | null }[];
  styles: string[];
  map: MapData;
}
export interface Step {
  type: 'artist' | 'release';
  id: number;
  name: string;
  year: number | null;
}
export interface Route {
  from: Named;
  to: Named;
  steps: Step[];
  map: MapData;
}
/** spelling: the other name that matched. by: whose record it is. */
export interface Hit {
  type: 'artist' | 'release' | 'label' | 'studio' | 'genre' | 'style' | 'song';
  id: number | string; // only a song's is text
  name: string;
  kind: string;
  records?: number | null;
  acts?: number; // of a song
  year?: number | null;
  lastYear?: number | null;
  spelling?: string | null;
  by?: string[] | null;
}
export interface Credit {
  artistId?: number | null;
  name?: string;
  creditedAs: string;
  kind: 'main' | 'track' | 'credit';
  role: string | null;
  roleDetail: string | null;
  tracks: string | null;
  verified: boolean;
}
export interface Pair {
  a: { id: number; name: string };
  b: { id: number; name: string };
  reason: string;
}
export interface Pairs {
  total: number;
  pairs: Pair[];
}
export interface ArtistDetail {
  id: number;
  name: string;
  otherProfiles: string[];
  alsoKnownAs: { id: number | null; name: string }[];
  possibleDuplicates: { id: number; name: string; reason: string }[];
  members: { id: number | null; name: string }[];
  memberOf: { id: number; name: string }[];
  releases: { id: number; albumId: number; title: string; year: number | null; credits: Credit[] }[];
}
/** sameAs: two names on any version that may be one person, or are one person under another name. */
export interface ReleaseDetail {
  id: number;
  title: string;
  year: number | null;
  country: string | null;
  formats: string[];
  songs: [position: string, title: string][];
  songPages: { line: number; id: string; acts: number }[]; // the ones that several acts recorded
  genres: string[];
  styles: string[];
  labels: { id: number | null; name: string; catalogNumber: string }[];
  studios: (Named & { records: number })[]; // where any version was recorded, and how many records the atlas has from there
  credits: Credit[];
  versions: { id: number; year: number | null; country: string | null; formats: string[] }[];
  sameAs: { a: number; b: number; alias: boolean }[];
}

export const MISSING = 'That is not in the atlas.';
export async function get<T>(path: string): Promise<T> {
  let missing = false;
  try {
    const res = await fetch(`/api${path}`, { signal: AbortSignal.timeout(20_000) });
    if (res.ok) return (await res.json()) as T;
    missing = res.status === 404 || res.status === 400; // 400: the address has something else than an ID
  } catch {
    /* offline, too slow, or cut off halfway */
  }
  throw new Error(missing ? MISSING : 'The atlas is not responding. Try again in a moment.');
}
/** Sends the contact form. wrong: something in it can't be right, such as the email address. */
export async function post(path: string, body: object): Promise<'sent' | 'wrong' | 'failed'> {
  try {
    const res = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    return res.ok ? 'sent' : res.status === 400 ? 'wrong' : 'failed';
  } catch {
    return 'failed';
  }
}
