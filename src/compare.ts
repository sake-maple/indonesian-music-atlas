import type { Release } from './parse.ts';

export interface Prototype {
  aliases: Record<string, string>;
  records: { title: string; releaseId?: number; masterId?: number; people: string[] }[];
}
export interface Result {
  title: string;
  versions: number[];
  confirmed: string[];
  notFound: string[];
  extra: string[];
}

/** Ignores case, accents, spaces, punctuation and the "(8)" that Discogs adds to shared names. */
export const nameKey = (s: string) =>
  s
    .replace(/\s\(\d+\)$/, '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

export function compare(prototype: Prototype, releases: Release[]): Result[] {
  const alias = new Map(Object.entries(prototype.aliases).map(([from, to]) => [nameKey(from), nameKey(to)]));
  const person = (s: string) => alias.get(nameKey(s)) ?? nameKey(s);

  return prototype.records.map((rec) => {
    const direct = releases.find((r) => r.id === rec.releaseId);
    const masterId = rec.masterId ?? direct?.masterId ?? null;
    // CD and cassette versions often carry different credits, so pool every version.
    const versions = releases.filter((r) => r === direct || (masterId !== null && r.masterId === masterId));
    const found = new Map<string, string>();
    for (const r of versions) {
      for (const c of r.credits) {
        const label = c.name.replace(/\s\(\d+\)$/, '');
        for (const name of [c.name, c.creditedAs]) if (name && !found.has(person(name))) found.set(person(name), label);
      }
    }
    const expected = new Set(rec.people.map(person));
    const known = new Set([...found].filter(([k]) => expected.has(k)).map(([, label]) => label));
    return {
      title: rec.title,
      versions: versions.map((r) => r.id),
      confirmed: rec.people.filter((p) => found.has(person(p))),
      notFound: rec.people.filter((p) => !found.has(person(p))),
      extra: [...new Set(found.values())].filter((label) => !known.has(label)).sort(),
    };
  });
}
