// Turns credits into words.
import type { Credit, Hit, Link, ReleaseDetail } from './api.ts';
import { count } from './words.ts';

const some = (list: string[], max: number) => (list.length <= max + 1 ? list.join(', ') : `${list.slice(0, max).join(', ')} and ${list.length - max} more`);

/** Goes between two stops of a route, which can run from the artist to the record or back: "Ade Paloh | is credited with Vocals on | Centralismo | released by | Sore". */
export function hop(l: Link | null, fromArtist: boolean): string {
  if (!l) return fromArtist ? 'is or was a member of' : 'has or had as a member'; // Discogs doesn't say when
  if (l.main) return fromArtist ? 'released' : 'released by';
  const known = l.roles.filter((r) => r !== 'Performer');
  if (known.length) {
    const list = some(known, 3);
    return fromArtist ? `is credited with ${list} on` : `with ${list}${/\bby$/i.test(list) ? '' : ' by'}`; // "Arranged By" already ends that way
  }
  if (l.track || l.roles.length) return fromArtist ? 'performed on' : 'with a performance by';
  return fromArtist ? 'worked on' : 'with work by';
}

/** What tells one search result from another with the same name: "act · 178 records · 1977–2021", and "by Chrisye" under a record. */
export const facts = (h: Hit) => [h.kind, h.records && count(h.records, 'record'), h.year && (h.lastYear && h.lastYear !== h.year ? `${h.year}–${h.lastYear}` : h.year)].filter(Boolean).join(' · ');
export const aside = (h: Hit) => (h.spelling ? `also “${h.spelling}”` : h.by?.length ? `by ${some(h.by, 2)}` : '');

/** Searches, not links to one album: Discogs has no listening links. A title like "Ketabo / Ampar Ampar Pisang" is two songs, and "=" starts a translation, so only the first part counts. */
export function listen(artist: string, title = ''): { name: string; url: string }[] {
  const words = encodeURIComponent(`${artist} ${title.split(/ [/=•] /)[0]}`.replaceAll('/', ' ').trim());
  return [{ name: 'Spotify', url: `https://open.spotify.com/search/${words}` }, { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${words}` }];
}

const SINGS = /^(?!backing|harmony).*\b(vocals?|voice|vocalese|rap)$/i, WRITES = /^(composed|written|lyrics|music|words)[ -]by$|^songwriter$/i;
/** The songs of a record, each with its own artist if it has one, who sings it and who writes it. A credit goes with a song only when it's clear which one is meant. */
export function songs({ songs, credits }: Pick<ReleaseDetail, 'songs' | 'credits'>) {
  const short = (s: string) => s.trim().toLowerCase().replace(/^0+(?=\d)/, ''); // "05" is 5
  const names = songs.map(([position, title]) => short(position || title)), numbered = songs.some(([position]) => position);
  const at = (s: string) => { const i = names.indexOf(short(s)); return i === names.lastIndexOf(short(s)) ? i : -1; }; // two discs can both have a song 1
  const rows = songs.map(([position, title]) => ({ position, title, heading: numbered && !position, by: [] as Credit[], sings: [] as Credit[], writes: [] as Credit[] }));
  for (const c of credits) {
    if (!c.tracks) continue;
    const list = c.kind === 'track' ? 'by' : SINGS.test(c.role ?? '') ? 'sings' : WRITES.test(c.role ?? '') ? 'writes' : null;
    if (!list) continue;
    const meant = at(c.tracks) >= 0 ? [c.tracks] : c.tracks.split(/\s*[,&]\s*/); // a title can have a comma too
    for (const part of meant) {
      const [from, to = from] = at(part) >= 0 ? [part] : part.split(/\s+to\s+|\s*[-–—]\s*/); // "A1 to A5"
      const first = at(from!), last = at(to!);
      if (first >= 0) for (const row of rows.slice(first, last + 1)) if (!row.heading && !row[list].some((o) => (o.artistId ?? o.name) === (c.artistId ?? c.name))) row[list].push(c);
    }
  }
  for (const row of rows) if (row.by.length || row.sings.length || row.writes.length) row.heading = false;
  return rows;
}

/** One line per person: their roles without repeats. */
export function roles(credits: Credit[]): string {
  const text = credits.map((c) => (c.kind === 'main' ? 'Main artist' : c.kind === 'track' ? `Track ${c.tracks}` : c.role ? c.role + (c.roleDetail ? ` (${c.roleDetail})` : '') : 'Role unknown'));
  return [...new Set(text)].join(', ');
}

/** The most somebody did on a record: it is theirs, they have a song on it, or they are only credited. */
export const PARTS = { main: 'Main artist', track: 'Track artist', credit: 'Credited' };
export type Part = keyof typeof PARTS;
export const part = (credits: Pick<Credit, 'kind'>[]): Part => (Object.keys(PARTS) as Part[]).find((p) => credits.some((c) => c.kind === p)) ?? 'credit';

/** What somebody did on a record, from its link on the map. */
export const linkRoles = (l: Link) => { const all = [l.main ? 'Main artist' : '', ...l.roles].filter(Boolean); return all.length ? all : [l.track ? 'Track artist' : 'Role unknown']; };

/** What to call a version: "On this 1977 cassette". */
export function medium(formats: string[]): string {
  const first = formats[0]?.split(',')[0] ?? '';
  return ({ Cassette: 'cassette', CD: 'CD', CDr: 'CDr', Vinyl: 'vinyl', Shellac: 'shellac', File: 'digital release', DVD: 'DVD' } as Record<string, string>)[first] ?? 'release';
}

/** Every version of a record by year, the ones without a year last, and who is only credited from that year on. */
export interface Edition { year: number | null; versions: Pick<ReleaseDetail, 'id' | 'country' | 'formats'>[]; people: { id: number; name: string; link: Link }[] }
export function editions(release: Pick<ReleaseDetail, 'id' | 'year' | 'country' | 'formats' | 'versions'>, people: Edition['people']): Edition[] {
  const byYear = new Map<number | null, Edition>();
  const at = (year: number | null) => { if (!byYear.has(year)) byYear.set(year, { year, versions: [], people: [] }); return byYear.get(year)!; };
  for (const v of [release, ...release.versions]) at(v.year).versions.push(v);
  for (const p of people) if (p.link.edition) at(p.link.edition).people.push(p);
  return [...byYear.values()].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999));
}
