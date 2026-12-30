export interface Album { id: number; title: string; year: number | null; compilation: boolean; versions: number[]; genres: string[]; styles: string[]; labels: number[] }
export interface Link { artistId: number; name: string; albumId: number; main: boolean; track: boolean; roles: string[]; verified: boolean }
/** band: Discogs lists members. inBand: Discogs lists this artist as a member of a band. */
export interface Band { id: number; band: boolean; inBand: boolean }
export interface GraphData { month: string | null; albums: Album[]; labels: { id: number; name: string }[]; links: Link[]; bands: Band[]; members: { bandId: number; memberId: number }[] }
export interface Step { type: 'artist' | 'release' | 'label'; id: number; name: string; year: number | null }
export interface Credit { artistId?: number | null; name?: string; creditedAs: string; kind: 'main' | 'track' | 'credit'; role: string | null; roleDetail: string | null; tracks: string | null; verified: boolean }
export interface Pair { a: { id: number; name: string }; b: { id: number; name: string }; reason: string }
export interface ArtistDetail { id: number; name: string; otherProfiles: string[]; alsoKnownAs: { id: number | null; name: string }[]; possibleDuplicates: { id: number; name: string; reason: string }[]; members: { id: number | null; name: string }[]; memberOf: { id: number; name: string }[]; releases: { id: number; title: string; year: number | null; credits: Credit[] }[] }
export interface ReleaseDetail { id: number; title: string; year: number | null; country: string | null; formats: string[]; labels: { id: number; name: string; catalogNumber: string }[]; companies: { name: string; role: string }[]; credits: Credit[]; versions: { id: number; year: number | null; country: string | null; formats: string[] }[] }

/** Artists and albums have separate Discogs IDs that can clash, so map keys carry the type. */
export interface Node { key: string; type: 'record' | 'band' | 'act' | 'person'; id: number; name: string; year: number | null; links: Edge[]; minor: boolean; album?: Album }
/** An artist's credit on an album, or without a link, a member's place in a band. */
export interface Edge { key: string; artist: Node; to: Node; link: Link | null }
export interface Graph { nodes: Node[]; edges: Edge[]; byKey: Map<string, Node>; edgeByKey: Map<string, Edge>; albumOf: Map<number, number>; labels: Map<number, string> }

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
    byKey.set(`r${a.id}`, { key: `r${a.id}`, type: 'record', id: a.id, name: a.title, year: a.year, links: [], minor: false, album: a });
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
    const edge = { key: `${key}-r${link.albumId}`, artist, to: byKey.get(`r${link.albumId}`)!, link };
    return edge;
  });
  for (const m of data.members) edges.push({ key: `a${m.memberId}-a${m.bandId}`, artist: byKey.get(`a${m.memberId}`)!, to: byKey.get(`a${m.bandId}`)!, link: null });
  for (const e of edges) { e.artist.links.push(e); e.to.links.push(e); }
  const nodes = [...byKey.values()];
  for (const n of nodes) n.minor = n.type === 'person' && n.links.length < 2;
  return { nodes, edges, byKey, edgeByKey: new Map(edges.map((e) => [e.key, e])), albumOf, labels: new Map(data.labels.map((l) => [l.id, l.name])) };
}

const decadeOf = (year: number) => Math.floor(year / 10) * 10;

/** Records with something in common, and the acts that released them. */
export interface Group { name: string; records: Node[]; compilations: Node[]; acts: { node: Node; records: number }[] }
/** decade is null for records without a year. */
export interface Era extends Group { decade: number | null }

export function group(name: string, records: Node[]): Group {
  const acts = new Map<Node, number>(), compilations: Node[] = [];
  for (const r of records) {
    const mains = r.links.filter((e) => e.link?.main);
    if (!mains.length) compilations.push(r);
    for (const { artist } of mains) acts.set(artist, (acts.get(artist) ?? 0) + 1);
  }
  return { name, records, compilations, acts: [...acts].map(([node, count]) => ({ node, records: count })).sort((a, b) => b.records - a.records || a.node.name.localeCompare(b.node.name)) };
}

/** Records by genre, style, label or decade, largest group first. A record can be in several. */
export function recordsBy<K>(records: Node[], keys: (album: Album) => K[]): Map<K, Node[]> {
  const found = new Map<K, Node[]>();
  for (const r of records) for (const key of r.album ? keys(r.album) : []) found.set(key, [...(found.get(key) ?? []), r]);
  return new Map([...found].sort((a, b) => b[1].length - a[1].length));
}

/** Albums by the decade of their earliest known version, oldest first. */
export function eras(graph: Graph): Era[] {
  return [...recordsBy(graph.nodes, (a) => [a.year ? decadeOf(a.year) : null])]
    .map(([decade, records]) => ({ decade, ...group(decade ? `${decade}s` : 'Year unknown', records) }))
    .sort((a, b) => (a.decade ?? Infinity) - (b.decade ?? Infinity));
}

/** Acts to start from: the ones with the most records among those that began in the same decade, so no list has to be kept by hand. */
export function starters(graph: Graph, perDecade = 3): { node: Node; decade: number }[] {
  const all = graph.nodes.filter((n) => n.type === 'band' || n.type === 'act').flatMap((node) => {
    const years = node.links.flatMap((e) => (e.link?.main && e.to.year) || []).sort((a, b) => a - b);
    return years.length < 3 ? [] : [{ node, decade: decadeOf(years[0]!), records: years.length }];
  }).sort((a, b) => a.decade - b.decade || b.records - a.records);
  return all.filter((s, i) => all[i - perDecade]?.decade !== s.decade);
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

/** One line per person: their roles without repeats. */
export function roles(credits: Credit[]): string {
  const text = credits.map((c) => (c.kind === 'main' ? 'Main artist' : c.kind === 'track' ? `Track ${c.tracks}` : c.role ? c.role + (c.roleDetail ? ` (${c.roleDetail})` : '') : 'Role unknown'));
  return [...new Set(text)].join(', ');
}
