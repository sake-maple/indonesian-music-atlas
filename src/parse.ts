import { SaxesParser } from 'saxes';

export interface Credit {
  artistId: number;
  /** Name of the Discogs profile, including any "(8)" suffix. */
  name: string;
  /** Name printed on this release, when it differs from the profile. */
  creditedAs: string | null;
  role: string;
  /** The part in brackets, such as "Strings" in "Arranged By [Strings]". */
  roleDetail: string | null;
  /** Track range as written on Discogs, or the track's own position. Null means the whole release. */
  tracks: string | null;
}
export interface ArtistRef { artistId: number; name: string; creditedAs: string | null }
export interface Track { position: string; title: string; duration: string; artists: ArtistRef[] }
export interface Release {
  id: number;
  masterId: number | null;
  title: string;
  year: number | null;
  released: string | null;
  country: string | null;
  labels: { labelId: number; name: string; catalogNumber: string }[];
  formats: string[];
  genres: string[];
  styles: string[];
  artists: ArtistRef[];
  credits: Credit[];
  tracks: Track[];
  dataQuality: string | null;
}

interface El { name: string; attrs: Record<string, string>; kids: El[]; text: string }

/** Only matching releases get here, so a small tree is simpler than a state machine. */
function toTree(xml: string): El {
  const root: El = { name: '', attrs: {}, kids: [], text: '' };
  const stack = [root];
  const parser = new SaxesParser();
  parser.on('error', (e) => { throw e; });
  parser.on('opentag', (tag) => {
    const el: El = { name: tag.name, attrs: tag.attributes as Record<string, string>, kids: [], text: '' };
    stack.at(-1)!.kids.push(el);
    stack.push(el);
  });
  parser.on('text', (t) => { stack.at(-1)!.text += t; });
  parser.on('closetag', () => { stack.pop(); });
  parser.write(xml).close();
  return root.kids[0]!;
}

const kid = (el: El | undefined, name: string) => el?.kids.find((k) => k.name === name);
const kids = (el: El | undefined, list: string, item: string) => kid(el, list)?.kids.filter((k) => k.name === item) ?? [];
const text = (el: El | undefined, name: string) => kid(el, name)?.text.trim() || null;

/** "Engineer [Studio A, B], Mixed By" becomes two roles. Commas inside brackets do not split. */
export function splitRoles(raw: string): { role: string; roleDetail: string | null }[] {
  const parts: string[] = [];
  let depth = 0, part = '';
  for (const ch of raw) {
    if (ch === '[') depth++;
    if (ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { parts.push(part); part = ''; } else part += ch;
  }
  parts.push(part);
  return parts.map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = /^(.*?)\s*\[(.*)\]$/s.exec(p);
    return m ? { role: m[1]!.trim(), roleDetail: m[2]!.trim() } : { role: p, roleDetail: null };
  });
}

const artistRef = (a: El): ArtistRef => ({
  artistId: Number(text(a, 'id') ?? 0),
  name: text(a, 'name') ?? '',
  creditedAs: text(a, 'anv'),
});

const credits = (owner: El, position: string | null): Credit[] =>
  kids(owner, 'extraartists', 'artist').flatMap((a) =>
    splitRoles(text(a, 'role') ?? '').map((r) => ({ ...artistRef(a), ...r, tracks: position ?? text(a, 'tracks') })));

export function parseRelease(raw: Buffer): Release {
  // XML forbids these control characters, but user-entered notes can contain them.
  const xml = raw.toString('utf8', raw.indexOf('<release ')).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  const r = toTree(xml);
  const tracks: Track[] = [];
  const trackCredits: Credit[] = [];
  const walk = (t: El) => {
    const position = text(t, 'position') ?? '';
    tracks.push({ position, title: text(t, 'title') ?? '', duration: text(t, 'duration') ?? '', artists: kids(t, 'artists', 'artist').map(artistRef) });
    trackCredits.push(...credits(t, position || text(t, 'title')));
    kids(t, 'sub_tracks', 'track').forEach(walk);
  };
  kids(r, 'tracklist', 'track').forEach(walk);

  const released = text(r, 'released');
  const year = Number(/^\d{4}/.exec(released ?? '')?.[0] ?? 0);
  return {
    id: Number(r.attrs.id),
    masterId: Number(text(r, 'master_id') ?? 0) || null,
    title: text(r, 'title') ?? '',
    year: year || null,
    released,
    country: text(r, 'country'),
    labels: kids(r, 'labels', 'label').map((l) => ({ labelId: Number(l.attrs.id), name: l.attrs.name ?? '', catalogNumber: l.attrs.catno ?? '' })),
    formats: kids(r, 'formats', 'format').map((f) => [f.attrs.name, ...kids(f, 'descriptions', 'description').map((d) => d.text.trim())].filter(Boolean).join(', ')),
    genres: kids(r, 'genres', 'genre').map((g) => g.text.trim()),
    styles: kids(r, 'styles', 'style').map((s) => s.text.trim()),
    artists: kids(r, 'artists', 'artist').map(artistRef),
    credits: [...credits(r, null), ...trackCredits],
    tracks,
    dataQuality: text(r, 'data_quality'),
  };
}
