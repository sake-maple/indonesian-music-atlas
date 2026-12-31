// What the API answers, and the one function that asks it.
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
/** spelling: the other name that matched. by: whose record it is. */
export interface Hit { type: 'artist' | 'release' | 'label' | 'genre' | 'style'; id: number; name: string; kind: string; records?: number | null; year?: number | null; lastYear?: number | null; spelling?: string | null; by?: string[] | null }
export interface Credit { artistId?: number | null; name?: string; creditedAs: string; kind: 'main' | 'track' | 'credit'; role: string | null; roleDetail: string | null; tracks: string | null; verified: boolean }
export interface Pair { a: { id: number; name: string }; b: { id: number; name: string }; reason: string }
export interface Pairs { total: number; pairs: Pair[] }
export interface ArtistDetail { id: number; name: string; otherProfiles: string[]; alsoKnownAs: { id: number | null; name: string }[]; possibleDuplicates: { id: number; name: string; reason: string }[]; members: { id: number | null; name: string }[]; memberOf: { id: number; name: string }[]; releases: { id: number; albumId: number; title: string; year: number | null; credits: Credit[] }[] }
export interface ReleaseDetail { id: number; title: string; year: number | null; country: string | null; formats: string[]; songs: [position: string, title: string][]; genres: string[]; styles: string[]; labels: { id: number | null; name: string; catalogNumber: string }[]; credits: Credit[]; versions: { id: number; year: number | null; country: string | null; formats: string[] }[] }

export async function get<T>(path: string): Promise<T> {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(res.status === 404 ? 'That is not in the atlas.' : 'The atlas is not responding. Try again in a moment.');
  return res.json() as Promise<T>;
}
