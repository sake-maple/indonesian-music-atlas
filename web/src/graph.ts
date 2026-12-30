export interface Album { id: number; title: string; year: number | null; versions: number[] }
/** links counts the whole atlas, not just the part on the map. */
export interface Artist { id: number; name: string; type: 'band' | 'act' | 'person'; links: number }
/** edition: the year of a later version, such as a reissue, when no earlier one credits the artist. */
export interface Link { artistId: number; albumId: number; main: boolean; track: boolean; roles: string[]; verified: boolean; edition: number | null }
export interface MapData { albums: Album[]; artists: Artist[]; links: Link[]; members: { bandId: number; memberId: number }[]; near?: [number, number][] }
export interface Named { id: number; name: string }
export interface Start { month: string | null; decades: { decade: number | null; records: number }[]; genres: string[]; starts: (Named & { decade: number })[] }
/** listed: a label's records, or elsewhere the ones without a main artist. The lists can be shorter than their counts. */
export interface Group { name: string; records: number; actCount: number; acts: (Named & { records: number })[]; listedCount: number; listed: { id: number; title: string; year: number | null }[]; styles: string[]; map: MapData }
export interface Step { type: 'artist' | 'release'; id: number; name: string; year: number | null }
export interface Route { from: Named; to: Named; steps: Step[]; map: MapData }
export interface Hit { type: 'artist' | 'release' | 'label' | 'genre' | 'style'; id: number; name: string; kind: string }
export interface Credit { artistId?: number | null; name?: string; creditedAs: string; kind: 'main' | 'track' | 'credit'; role: string | null; roleDetail: string | null; tracks: string | null; verified: boolean }
export interface Pair { a: { id: number; name: string }; b: { id: number; name: string }; reason: string }
export interface Pairs { total: number; pairs: Pair[] }
export interface ArtistDetail { id: number; name: string; otherProfiles: string[]; alsoKnownAs: { id: number | null; name: string }[]; possibleDuplicates: { id: number; name: string; reason: string }[]; members: { id: number | null; name: string }[]; memberOf: { id: number; name: string }[]; releases: { id: number; albumId: number; title: string; year: number | null; credits: Credit[] }[] }
export interface ReleaseDetail { id: number; title: string; year: number | null; country: string | null; formats: string[]; genres: string[]; styles: string[]; labels: { id: number | null; name: string; catalogNumber: string }[]; credits: Credit[]; versions: { id: number; year: number | null; country: string | null; formats: string[] }[] }

/** Artists and albums have separate Discogs IDs that can clash, so map keys carry the type. */
export interface Node { key: string; type: 'record' | 'band' | 'act' | 'person'; id: number; name: string; year: number | null; links: Edge[]; degree: number; minor: boolean }
/** An artist's credit on an album, or without a link, a member's place in a band. near: two acts that share a record or a person not on this map. */
export interface Edge { key: string; artist: Node; to: Node; link: Link | null; near?: true }
export interface Graph { nodes: Node[]; edges: Edge[]; byKey: Map<string, Node>; edgeByKey: Map<string, Edge>; albumOf: Map<number, number> }

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'That is not in the atlas.' : 'The atlas is not responding. Try again in a moment.');
  return res.json() as Promise<T>;
}

export function buildGraph(data: MapData): Graph {
  const byKey = new Map<string, Node>(), albumOf = new Map<number, number>();
  for (const a of data.albums) {
    byKey.set(`r${a.id}`, { key: `r${a.id}`, type: 'record', id: a.id, name: a.title, year: a.year, links: [], degree: 0, minor: false });
    for (const v of a.versions) albumOf.set(v, a.id);
  }
  for (const a of data.artists) byKey.set(`a${a.id}`, { key: `a${a.id}`, type: a.type, id: a.id, name: a.name, year: null, links: [], degree: a.links, minor: a.type === 'person' && a.links < 2 });
  const edge = (artist: string, to: string, link: Link | null): Edge => ({ key: `${artist}-${to}`, artist: byKey.get(artist)!, to: byKey.get(to)!, link });
  const edges = [...data.links.map((l) => edge(`a${l.artistId}`, `r${l.albumId}`, l)), ...data.members.map((m) => edge(`a${m.memberId}`, `a${m.bandId}`, null))];
  const joined = new Set(edges.flatMap((e) => [e.key, `${e.to.key}-${e.artist.key}`]));
  for (const [a, b] of data.near ?? []) if (byKey.has(`a${a}`) && byKey.has(`a${b}`) && !joined.has(`a${a}-a${b}`)) edges.push({ ...edge(`a${a}`, `a${b}`, null), near: true });
  for (const e of edges) { e.artist.links.push(e); e.to.links.push(e); }
  const nodes = [...byKey.values()];
  for (const n of nodes) if (n.type === 'record') n.degree = n.links.length;
  return { nodes, edges, byKey, edgeByKey: new Map(edges.map((e) => [e.key, e])), albumOf };
}

const some = (list: string[], max: number) => (list.length <= max + 1 ? list.join(', ') : `${list.slice(0, max).join(', ')} and ${list.length - max} more`);

/** Goes between the two ends of an edge: "Ade Paloh | is credited with Vocals on | Centralismo". */
export function phrase(l: Link | null): string {
  if (!l) return 'is or was a member of'; // Discogs doesn't say when
  if (l.main) return 'released';
  const known = l.roles.filter((r) => r !== 'Performer');
  if (known.length) return `is credited with ${some(known, 3)} on`;
  return l.track || l.roles.length ? 'performed on' : 'worked on';
}

/** Searches, not links to one album: Discogs has no listening links. A title like "Ketabo / Ampar Ampar Pisang" is two songs, and "=" starts a translation, so only the first part counts. */
export function listen(artist: string, title = ''): { name: string; url: string }[] {
  const words = encodeURIComponent(`${artist} ${title.split(/ [/=•] /)[0]}`.replaceAll('/', ' ').trim());
  return [{ name: 'Spotify', url: `https://open.spotify.com/search/${words}` }, { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${words}` }];
}

/** One line per person: their roles without repeats. */
export function roles(credits: Credit[]): string {
  const text = credits.map((c) => (c.kind === 'main' ? 'Main artist' : c.kind === 'track' ? `Track ${c.tracks}` : c.role ? c.role + (c.roleDetail ? ` (${c.roleDetail})` : '') : 'Role unknown'));
  return [...new Set(text)].join(', ');
}
