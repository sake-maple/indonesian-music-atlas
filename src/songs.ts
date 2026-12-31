// Works out which acts recorded the same song. Discogs has no songs, only the tracks of each record.
// A title is not enough: of two acts with the same title that both name a writer, only one pair in six names the same one.
// So a song is a title plus a writer, and src/load-songs.ts saves the ones that several acts recorded.
import { songs as tracksOf } from '../web/src/lib/credits.ts';
import type { Credit } from '../web/src/lib/api.ts';

export interface Release {
  id: number;
  albumId: number;
  title: string;
  year: number | null;
  songs: [position: string, title: string][];
  credits: Credit[]; // without placeholders such as "Various", and with duplicate profiles merged
}
export interface Person {
  id: number;
  name: string;
}
/** An act's record with the song. The id and year are those of the oldest version that has it. named: a version names the writer. */
export interface SongRecord {
  id: number;
  title: string;
  year: number | null;
  named: boolean;
  others: Person[]; // who else the song is by, such as the other half of a duet
}
export interface SongAct extends Person {
  named: boolean;
  records: SongRecord[];
}
/** either: records disagree about the writer, instead of naming several together. */
export interface Song {
  id: string;
  title: string;
  writers: Person[];
  either: boolean;
  acts: SongAct[];
  named: number; // how many acts have a record that names the writer
}
/** Which song a line of a release's list is. */
export interface SongPlace {
  releaseId: number;
  line: number;
  songId: string;
}

// Words in brackets that say which version it is, and are not part of the title.
const VERSION =
  /\b(live|remix|mix|version|versi|demo|instrumental\w*|karaoke|minus one|acc?oustic|akustik|reprise|bonus|edit|remaster\w*|original|vervolg|cipt|ciptaan|medley|single|album|unplugged|cover|feat|ft|vocal|vokal|piano|dub|new|baru|19\d\d|20\d\d)\b/;
// The kind of song in front of its title: "Lgm. Bengawan Solo", "Stb. II Baju Biru".
const KIND =
  /^(kr|kroncong|keroncong|krontjong|kerontjong|lgm|lg|langgam|stb|stambul|lagu|gending|gd)\b *((i{1,3}|iv|\d)\b *)?/;
const NO_TITLE =
  /^(untitled\d*|intro.*|outro|interlude|instrumental|skit|prelude|part.{0,3}|track\d*|side[ab]|\d+|medley.*|opening|closing|bonus.*|notitle|unknown)$/;
const NOBODY = /^(nn|noname|unknown|unknownartist|traditional|trad|various|anonymous)$/;

const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** From the spelling before 1972 to today's: "tj" is c, "dj" is j, "nj" is ny, "sj" is sy and "oe" is u. A "nj" alone can be today's, as in "panjang". */
const respell = (text: string) =>
  /tj|dj|oe|sj|\bnj/.test(text)
    ? text
        .replaceAll('tj', 'c')
        .replaceAll('dj', '\u0001')
        .replaceAll('nj', 'ny')
        .replaceAll('sj', 'sy')
        .replaceAll('oe', 'u')
        .replaceAll('\u0001', 'j')
    : text;
/** The same for every spelling of a title, or nothing for a title that says nothing. */
export function titleKey(title: string): { key: string; words: number } | undefined {
  let t = plain(title)
    .split(' = ')[0]! // a translation
    .replace(/\([^)]*\)|\[[^\]]*\]/g, (part) => (VERSION.test(part) ? ' ' : part))
    .replace(/\s-\s.*\b(live|remix|version|karaoke|instrumental)\b.*$/, '')
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const rest = t.replace(KIND, '').trim();
  if (rest.length > 2) t = rest;
  t = respell(t);
  const key = t.replaceAll(' ', '');
  // Only plain letters, because the key is in the page's address.
  return /^[a-z0-9]{2,100}$/.test(key) && !NO_TITLE.test(key) ? { key, words: t.split(' ').length } : undefined;
}

/** How many letters to change to get from one name to the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}
const nameKey = (name: string) => respell(plain(name)).replace(/[^\p{L}\p{N}]+/gu, '');
/** "Arimah" and "Alimah", or "Gesang" and "Gesang Martohartono". Only asked about two writers of the same title. */
function alike(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5) return false;
  return a.includes(b) || b.includes(a) || distance(a, b) <= 0.2 * Math.max(a.length, b.length);
}

interface Take {
  release: Release;
  line: number;
  title: string;
  by: Person[];
  writers: { id: number; name: string; key: string }[];
}
const actsOf = (takes: Take[]) => new Set(takes.map((t) => t.by[0]!.id));
/** The most common one, and of equals the first in the alphabet, so that a load gives the same answer twice. */
function ranked<T>(list: T[], keyOf: (x: T) => string): { item: T; times: number }[] {
  const found = new Map<string, { item: T; times: number }>();
  for (const item of list) {
    const known = found.get(keyOf(item));
    if (known) known.times++;
    else found.set(keyOf(item), { item, times: 1 });
  }
  return [...found.entries()].sort(([a, x], [b, y]) => y.times - x.times || (a < b ? -1 : 1)).map(([, x]) => x);
}

/** same: pairs of profiles that are or may be one person. Only used to tell whether two records name the same writer. */
export function findSongs(releases: Release[], same: [number, number][] = []) {
  const parent = new Map<number, number>();
  const root = (id: number): number => {
    let at = id;
    while (parent.has(at)) at = parent.get(at)!;
    return at;
  };
  for (const [a, b] of same) if (root(a) !== root(b)) parent.set(root(a), root(b));
  const agree = (a: Take, b: Take) =>
    a.writers.some((x) => b.writers.some((y) => (x.id && root(x.id) === root(y.id)) || alike(x.key, y.key)));

  const titles = new Map<string, { words: number; takes: Take[] }>();
  for (const release of releases) {
    const main = release.credits.filter((c) => c.kind === 'main');
    tracksOf(release).forEach((row, line) => {
      if (row.heading) return;
      const by = (row.by.length ? row.by : main).flatMap((c) =>
        c.artistId ? [{ id: c.artistId, name: c.name! }] : [],
      );
      const title = titleKey(row.title);
      if (!title || !by.length || /^instrumental$/i.test(by[0]!.name)) return;
      const writers = row.writes
        .map((c) => ({ id: c.artistId ?? 0, name: c.name ?? c.creditedAs, key: nameKey(c.name ?? c.creditedAs) }))
        .filter((w) => w.key.length > 1 && !NOBODY.test(w.key));
      const known = titles.get(title.key) ?? { words: title.words, takes: [] };
      known.takes.push({ release, line, title: row.title, by, writers });
      titles.set(title.key, known);
    });
  }

  const songs: Song[] = [],
    places: SongPlace[] = [];
  for (const [key, { words, takes }] of titles) {
    const named = takes.filter((t) => t.writers.length),
      silent = takes.filter((t) => !t.writers.length);
    if (actsOf(named).size < 2) continue;
    let groups: Take[][] = [];
    for (const take of named) {
      const fits = groups.filter((g) => g.some((other) => agree(take, other)));
      groups = [...groups.filter((g) => !fits.includes(g)), [take, ...fits.flat()]];
    }
    const sized = groups.map((group) => ({ group, acts: actsOf(group) })).sort((a, b) => b.acts.size - a.acts.size);
    const total = sized.reduce((sum, g) => sum + g.acts.size, 0),
      first = sized[0]!;
    // A record that names no writer has the song this title nearly always is. Hiding what is known and guessing it back is right in 86 of 100 cases.
    const clear = first.acts.size >= 0.8 * total && (first.acts.size >= 3 || (first.acts.size === 2 && words >= 3));
    for (const { group, acts } of sized) {
      if (acts.size < 2) continue;
      // An act that names the writer on one record sings the same song on its others, unless it has two songs with this title.
      const theirs = silent.filter((t) => {
        const own = sized.filter((g) => g.acts.has(t.by[0]!.id));
        return own.length ? own.length === 1 && own[0]!.acts === acts : clear && acts === first.acts;
      });
      const all = [...group, ...theirs];
      if (actsOf(all).size < 3) continue;
      const song = describe(key, group, all);
      if (!song || songs.some((s) => s.id === song.id)) continue;
      songs.push(song);
      places.push(...all.map((t) => ({ releaseId: t.release.id, line: t.line, songId: song.id })));
    }
  }
  songs.sort((a, b) => b.acts.length - a.acts.length || (a.id < b.id ? -1 : 1));
  return { songs, places };
}

const older = (a: { year: number | null; id: number }, b: { year: number | null; id: number }) =>
  (a.year ?? 9999) - (b.year ?? 9999) || a.id - b.id;

function describe(key: string, named: Take[], all: Take[]): Song | undefined {
  const credited = ranked(
    named.flatMap((t) => t.writers),
    (w) => String(w.id || w.key),
  ).filter((w) => w.times >= 0.3 * named.length);
  const writers: Take['writers'] = [];
  for (const { item } of credited) if (!writers.some((w) => alike(w.key, item.key))) writers.push(item);
  if (!writers[0]?.id) return undefined; // the address needs a writer with a profile
  const together = named.filter((t) => writers.every((w) => t.writers.some((o) => alike(o.key, w.key)))).length;

  const acts = new Map<number, SongAct>();
  const albums = new Map<string, SongRecord>();
  for (const { release, by, writers: known } of [...all].sort((a, b) => older(a.release, b.release))) {
    const [{ id, name }, ...others] = by as [Person, ...Person[]];
    const act = acts.get(id) ?? { id, name, named: false, records: [] };
    acts.set(id, act);
    act.named ||= known.length > 0;
    const album = `${id}-${release.albumId}`,
      record = albums.get(album);
    if (record) record.named ||= known.length > 0;
    else {
      const first = { id: release.id, title: release.title, year: release.year, named: known.length > 0, others };
      albums.set(album, first);
      act.records.push(first);
    }
  }
  // How it is mostly written, in today's spelling and without the kind of song in front.
  const spellings = ranked(
    all.map((t) => t.title.replace(/^(Lgm?|Kr|Stb)\.? +|\s*[([].*[)\]]$|\s=\s.*$/gi, '').trim()),
    (t) => t,
  ).map((s) => s.item);
  return {
    id: `${key}-${writers[0].id}`,
    title: spellings.find((t) => !/tj|dj|oe/i.test(t) && t !== t.toUpperCase()) ?? spellings[0]!,
    writers: writers.map(({ id, name }) => ({ id, name })),
    either: writers.length > 1 && together < 0.3 * named.length,
    acts: [...acts.values()].sort(
      (a, b) => (a.records[0]!.year ?? 9999) - (b.records[0]!.year ?? 9999) || a.name.localeCompare(b.name),
    ),
    named: [...acts.values()].filter((a) => a.named).length,
  };
}
