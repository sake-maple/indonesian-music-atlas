// A decade, genre, style or label as a shelf of cassettes, one per act, with arcs between linked acts. No Vue in here.
import type { Edge } from './graph.ts';

export interface Tape {
  id: number;
  name: string;
  records: number;
  size: number;
  at: number;
  linked: boolean;
}
/** from and to are places on the shelf. high runs to 100, for the longest arc. */
export interface Arc {
  key: string;
  from: number;
  to: number;
  high: number;
  member: boolean;
}

/** Puts linked acts close together, so the arcs stay short, and acts without links at the end. */
export function shelf(
  acts: { id: number; name: string; records: number }[],
  edges: Pick<Edge, 'key' | 'artist' | 'to' | 'link' | 'near'>[],
) {
  const index = new Map(acts.map((a, i) => [a.id, i]));
  const pairs = edges.flatMap((e) => {
    const a = index.get(e.artist.id),
      b = index.get(e.to.id);
    return e.link || a === undefined || b === undefined ? [] : [{ key: e.key, a, b, member: !e.near }];
  });
  const near = acts.map((_, i) => pairs.flatMap((p) => (p.a === i ? [p.b] : p.b === i ? [p.a] : [])));

  const order: number[] = [],
    seen = new Set<number>();
  /** Everyone an act is linked to, directly or through others, nearest first. */
  const around = (start: number) => {
    const list = [start];
    for (const i of list) for (const n of near[i]!) if (!list.includes(n)) list.push(n);
    return list;
  }; // grows while it runs
  for (const start of acts.keys()) {
    if (seen.has(start) || !near[start]!.length) continue;
    const group = around(start),
      own = pairs.filter((p) => group.includes(p.a)),
      place: number[] = [];
    const length = (list: number[]) => {
      list.forEach((v, i) => {
        place[v] = i;
      });
      return own.reduce((sum, p) => sum + Math.abs(place[p.a]! - place[p.b]!), 0);
    };
    let best = group,
      shortest = length(group);
    // From every start, move one act at a time to wherever the arcs get shortest, until nothing helps. Up to 35 ms for 40 acts.
    for (const from of group) {
      let list = around(from),
        now = length(list);
      for (let better = true; better;) {
        better = false;
        for (const act of list) {
          // the list as it was: a better one replaces it
          const rest = list.filter((v) => v !== act);
          for (let i = 0; i <= rest.length; i++) {
            const next = rest.toSpliced(i, 0, act),
              long = length(next);
            if (long < now) {
              now = long;
              list = next;
              better = true;
            }
          }
        }
      }
      if (now < shortest) {
        shortest = now;
        best = list;
      }
    }
    for (const i of best) seen.add(i);
    order.push(...best);
  }
  order.push(...[...acts.keys()].filter((i) => !seen.has(i)));

  const most = Math.max(...acts.map((a) => a.records));
  let total = 0;
  const tapes: Tape[] = order.map((i) => {
    const size = 1.2 + acts[i]!.records / most,
      at = total + size / 2;
    total += size;
    return { ...acts[i]!, size, at, linked: seen.has(i) };
  });
  const place = new Map(order.map((v, i) => [v, i])),
    far = (p: { a: number; b: number }) => Math.abs(tapes[place.get(p.a)!]!.at - tapes[place.get(p.b)!]!.at);
  const longest = Math.max(12, ...pairs.map(far)); // on a small shelf, arcs stay low
  const arcs: Arc[] = pairs.map((p) => ({
    key: p.key,
    from: Math.min(place.get(p.a)!, place.get(p.b)!),
    to: Math.max(place.get(p.a)!, place.get(p.b)!),
    high: 12 + 88 * (far(p) / longest),
    member: p.member,
  }));
  return { tapes, arcs, total };
}
