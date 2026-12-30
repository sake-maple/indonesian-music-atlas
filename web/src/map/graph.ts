// Turns one part of the atlas into dots and lines.
import type { Link, MapData } from '../lib/api.ts';

/** Artists and albums have separate Discogs IDs that can clash, so map keys carry the type. */
export interface Node { key: string; type: 'record' | 'band' | 'act' | 'person'; id: number; name: string; year: number | null; links: Edge[]; degree: number; minor: boolean }
/** An artist's credit on an album, or without a link, a member's place in a band. near: two acts that share a record or a person not on this map. */
export interface Edge { key: string; artist: Node; to: Node; link: Link | null; near?: true }
export interface Graph { nodes: Node[]; edges: Edge[]; byKey: Map<string, Node>; edgeByKey: Map<string, Edge>; albumOf: Map<number, number> }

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
