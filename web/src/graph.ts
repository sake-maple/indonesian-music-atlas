export interface Album { id: number; title: string; year: number | null; compilation: boolean; versions: number[] }
export interface Link { artistId: number; name: string; albumId: number; main: boolean; track: boolean; roles: string[]; verified: boolean }
/** band: Discogs lists members. inBand: Discogs lists this artist as a member of a band. */
export interface Band { id: number; band: boolean; inBand: boolean }
export interface GraphData { month: string | null; albums: Album[]; links: Link[]; bands: Band[] }
export interface Step { type: 'artist' | 'release'; id: number; name: string; year: number | null }
export interface Credit { artistId?: number | null; name?: string; creditedAs: string; kind: 'main' | 'track' | 'credit'; role: string | null; roleDetail: string | null; tracks: string | null; verified: boolean }
export interface Pair { a: { id: number; name: string }; b: { id: number; name: string }; reason: string }
export interface ArtistDetail { id: number; name: string; otherProfiles: string[]; alsoKnownAs: { id: number | null; name: string }[]; possibleDuplicates: { id: number; name: string; reason: string }[]; members: { id: number | null; name: string }[]; memberOf: { id: number; name: string }[]; releases: { id: number; title: string; year: number | null; credits: Credit[] }[] }
export interface ReleaseDetail { id: number; title: string; year: number | null; country: string | null; formats: string[]; labels: { name: string; catalogNumber: string }[]; companies: { name: string; role: string }[]; credits: Credit[]; versions: { id: number; year: number | null; country: string | null; formats: string[] }[] }

/** Artists and albums have separate Discogs IDs that can clash, so map keys carry the type. */
export interface Node { key: string; type: 'record' | 'band' | 'act' | 'person'; id: number; name: string; year: number | null; links: Edge[]; minor: boolean }
export interface Edge { key: string; artist: Node; album: Node; link: Link }
export interface Graph { nodes: Node[]; edges: Edge[]; byKey: Map<string, Node>; edgeByKey: Map<string, Edge>; albumOf: Map<number, number> }

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'That is not in the atlas.' : 'The atlas is not responding. Try again in a moment.');
  return res.json() as Promise<T>;
}

export function buildGraph(data: GraphData): Graph {
  const bands = new Map(data.bands.map((b) => [b.id, b]));
  const byKey = new Map<string, Node>();
  const albumOf = new Map<number, number>();
  for (const a of data.albums) {
    byKey.set(`r${a.id}`, { key: `r${a.id}`, type: 'record', id: a.id, name: a.title, year: a.year, links: [], minor: false });
    for (const v of a.versions) albumOf.set(v, a.id);
  }
  const edges = data.links.map((link): Edge => {
    const key = `a${link.artistId}`;
    const artist = byKey.get(key) ?? { key, type: 'person', id: link.artistId, name: link.name, year: null, links: [], minor: false };
    byKey.set(key, artist);
    // A band member who performs one track is still a person. A solo artist with a record is an act.
    const known = bands.get(link.artistId);
    if (known?.band) artist.type = 'band';
    else if (link.main || (link.track && !known?.inBand)) artist.type = 'act';
    const edge = { key: `${key}-r${link.albumId}`, artist, album: byKey.get(`r${link.albumId}`)!, link };
    edge.artist.links.push(edge);
    edge.album.links.push(edge);
    return edge;
  });
  const nodes = [...byKey.values()];
  for (const n of nodes) n.minor = n.type === 'person' && n.links.length < 2;
  return { nodes, edges, byKey, edgeByKey: new Map(edges.map((e) => [e.key, e])), albumOf };
}

const some = (list: string[], max: number) => (list.length <= max + 1 ? list.join(', ') : `${list.slice(0, max).join(', ')} and ${list.length - max} more`);

/** Goes between an artist and an album: "Ade Paloh | is credited with Vocals on | Centralismo". */
export function phrase(l: Link): string {
  if (l.main) return 'released';
  const known = l.roles.filter((r) => r !== 'Performer');
  if (known.length) return `is credited with ${some(known, 3)} on`;
  return l.track || l.roles.length ? 'performed on' : 'worked on';
}

/** One line per person: their roles without repeats. */
export function roles(credits: Credit[]): string {
  const text = credits.map((c) => (c.kind === 'main' ? 'Main artist' : c.kind === 'track' ? `Track ${c.tracks}` : c.role ? c.role + (c.roleDetail ? ` (${c.roleDetail})` : '') : 'Role unknown'));
  return [...new Set(text)].join(', ');
}
