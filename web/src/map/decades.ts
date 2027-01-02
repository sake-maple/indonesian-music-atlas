// Acts by decade, for a song's page. The ones without a year come last, as null.
export function byDecade<T extends { records: { year: number | null }[] }>(
  acts: T[],
): { decade: number | null; acts: T[] }[] {
  const decade = (a: T) => (a.records[0]!.year ? Math.floor(a.records[0]!.year / 10) * 10 : null);
  const known = acts.flatMap((a) => decade(a) ?? []),
    found: { decade: number | null; acts: T[] }[] = [];
  // A decade without anybody is there too, so that the tape doesn't skip time.
  if (known.length)
    for (let d = Math.min(...known); d <= Math.max(...known); d += 10)
      found.push({ decade: d, acts: acts.filter((a) => decade(a) === d) });
  const rest = acts.filter((a) => decade(a) === null);
  return rest.length ? [...found, { decade: null, acts: rest }] : found;
}

/** How many records one cassette in a heap stands for: 1, 2, 5, 10, 20 and so on, so that the highest heap has 60 at most. */
export function perCassette(highest: number): number {
  for (let ten = 1; ; ten *= 10) for (const n of [ten, ten * 2, ten * 5]) if (highest <= n * 60) return n;
}
