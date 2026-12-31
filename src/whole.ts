// Works out the whole map in advance: one dot per act, and lines between acts that share a record or a person.
import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from 'd3-force';

interface MapData {
  artists: { id: number; name: string }[];
  links: { artistId: number; albumId: number; main: boolean }[];
  members: { bandId: number; memberId: number }[];
}
/** acts: ID, name, every record they are on, x, y and whether it is in the big connected group. lines: pairs of places in acts. */
export interface Whole {
  acts: [number, string, number, number, number, 0 | 1][];
  lines: [number, number][];
  connected: number;
}
interface Dot extends SimulationNodeDatum {
  id: number;
  name: string;
  records: number;
  x: number;
  y: number;
}

const KEEP = 3; // the strongest links of each act. All of them would be a solid blot
export const radius = (records: number) => 2 + 1.5 * Math.sqrt(records);

export function whole({ artists, links, members }: MapData, ticks = 300): Whole {
  const names = new Map(artists.map((a) => [a.id, a.name]));
  const onAlbum = new Map<number, Set<number>>(),
    acts = new Map<number, Dot>(),
    joins = new Map<number, Set<number>>();
  const add = <K>(map: Map<K, Set<number>>, key: K, value: number) => {
    map.set(key, (map.get(key) ?? new Set()).add(value));
  };
  for (const l of links)
    if (l.main) {
      add(onAlbum, l.albumId, l.artistId);
      acts.set(l.artistId, { id: l.artistId, name: names.get(l.artistId)!, records: 0 } as Dot);
    }
  for (const l of links) {
    const act = acts.get(l.artistId);
    if (act) act.records++;
  } // guest spots and songs too, like on their page
  // Which acts each person joins. Someone on everybody's records says less about any two of them.
  for (const l of links) for (const act of onAlbum.get(l.albumId) ?? []) add(joins, l.artistId, act);
  for (const id of acts.keys()) add(joins, id, id);
  for (const m of members) if (acts.has(m.bandId)) add(joins, m.memberId, m.bandId);
  const near = new Map<number, Map<number, number>>();
  for (const found of joins.values())
    for (const a of found)
      for (const b of found)
        if (a !== b) {
          const of = near.get(a) ?? new Map<number, number>();
          near.set(a, of.set(b, (of.get(b) ?? 0) + 1 / (found.size - 1)));
        }
  const dots = [...acts.values()].sort((a, b) => b.records - a.records || a.id - b.id),
    place = new Map(dots.map((d, i) => [d.id, i]));
  const kept = new Set<string>();
  for (const [a, of] of near)
    for (const [b] of [...of].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, KEEP))
      kept.add([place.get(a)!, place.get(b)!].sort((x, y) => x - y).join());
  const lines = [...kept].map((k) => k.split(',').map(Number) as [number, number]);

  // Groups of acts that all reach each other, the biggest first.
  const next = dots.map((): number[] => []),
    seen = new Set<number>(),
    groups: Dot[][] = [];
  for (const [a, b] of lines) {
    next[a]!.push(b);
    next[b]!.push(a);
  }
  dots.forEach((_, i) => {
    if (seen.has(i)) return;
    const queue = [i];
    seen.add(i);
    for (const at of queue)
      for (const to of next[at]!)
        if (!seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
    groups.push(queue.map((at) => dots[at]!));
  });
  groups.sort((a, b) => b.length - a.length);
  const [main = [], ...loose] = groups,
    inMain = new Set(main);

  forceSimulation(main)
    .force(
      'link',
      forceLink(lines.filter(([a]) => inMain.has(dots[a]!)).map(([a, b]) => ({ source: dots[a]!, target: dots[b]! })))
        .distance(18)
        .strength(0.35),
    )
    .force('charge', forceManyBody<Dot>().strength(-24).distanceMax(900))
    .force('x', forceX<Dot>().strength(0.03))
    .force('y', forceY<Dot>().strength(0.045))
    .force(
      'collide',
      forceCollide<Dot>((d) => radius(d.records) + 2),
    )
    .stop()
    .tick(ticks);

  // Everyone else goes around it in an even ring, spread like the seeds of a sunflower, bigger groups on the inside.
  const TURN = Math.PI * (3 - Math.sqrt(5)),
    GAP = 15;
  const span = (list: number[]) => {
    const s = list.sort((a, b) => a - b),
      cut = Math.floor(s.length * 0.01);
    return [s[cut] ?? 0, s.at(-1 - cut) ?? 0] as const;
  };
  const [x0, x1] = span(main.map((d) => d.x)),
    [y0, y1] = span(main.map((d) => d.y));
  for (const d of main) {
    d.x -= (x0 + x1) / 2;
    d.y -= (y0 + y1) / 2;
  }
  const WIDE = Math.min(1.5, Math.max(0.8, Math.sqrt((x1 - x0 || 1) / (y1 - y0 || 1)))); // the ring follows the shape of the big group
  const away = (d: Dot) => Math.hypot(d.x / WIDE, d.y * WIDE),
    far = main.map(away).sort((a, b) => a - b);
  const edge = Math.min(far.at(-1) ?? 0, 1.15 * (far[Math.floor(far.length * 0.98)] ?? 0));
  for (const d of main)
    if (away(d) > edge) {
      const pull = edge / away(d);
      d.x *= pull;
      d.y *= pull;
    }
  let area = (edge * 1.03 + GAP) ** 2;
  loose.forEach((group, n) => {
    const reach = GAP * Math.sqrt(group.length),
      room = group.length === 1 ? GAP ** 2 : (1.2 * reach) ** 2; // seeds are even, groups need elbow room
    const r = Math.sqrt(area + room / 2);
    area += room;
    group.forEach((d, i) => {
      const from = 0.62 * GAP * Math.sqrt(i);
      d.x = WIDE * r * Math.cos(n * TURN) + from * Math.cos(i * TURN);
      d.y = (r / WIDE) * Math.sin(n * TURN) + from * Math.sin(i * TURN);
    });
  });
  return {
    acts: dots.map((d) => [d.id, d.name, d.records, Math.round(d.x), Math.round(d.y), inMain.has(d) ? 1 : 0]),
    lines,
    connected: main.length,
  };
}
