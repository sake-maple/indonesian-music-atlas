// A few records of a day, for the opening page. Its own page has them all.
import type { DayRecord } from '../web/src/lib/api.ts';

/** A record as the database gives it. known: how many compilations its act is on, which says best how well people know it. */
export interface Dated extends DayRecord {
  known: number;
  genres: string[];
  styles: string[];
}

/** Small scenes that put a full date on everything. They would fill the strip, and their titles are often not for an opening page. */
const LOUD = ['Goregrind', 'Pornogrind', 'Grindcore', 'Noisecore', 'Noise', 'Harsh Noise Wall'];

/** By the best known acts, one of each, from as many genres as there are. From old to new. */
export function highlights(records: Dated[], most = 5): number[] {
  const by = (r: Dated) => r.by.join(),
    genre = (r: Dated) => r.genres[0] ?? '';
  const rest = records
    .filter((r) => !r.various && !r.styles.some((s) => LOUD.includes(s)))
    .sort((a, b) => b.known - a.known || a.year - b.year);
  const taken: Dated[] = [];
  const take = (fits: (r: Dated) => boolean) => {
    for (const r of rest)
      if (taken.length < most && !taken.some((t) => t === r || by(t) === by(r)) && fits(r)) taken.push(r);
  };
  take((r) => !taken.some((t) => genre(t) === genre(r)));
  take(() => true);
  return taken.sort((a, b) => a.year - b.year).map((r) => r.id);
}
