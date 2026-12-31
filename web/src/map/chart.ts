// A story as a chart: records from old to new, one strip of tape per person, and who was in which band.
import type { Edge, Graph, Node } from './graph.ts';

/** tape: the strip runs in from the left, on to the right, or both. Between two credits it runs on past the records without one. */
export interface Cell {
  record: Node;
  credit?: Edge;
  left: boolean;
  right: boolean;
}
export interface Row {
  person: Node;
  cells: Cell[];
}

export interface Band {
  band: Node;
  members: Node[];
}

export function chart(graph: Graph): { records: Node[]; rows: Row[]; bands: Band[] } {
  const records = graph.nodes
    .filter((n) => n.type === 'record')
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id - b.id);
  const rows = graph.nodes
    .filter((n) => n.type !== 'record')
    .flatMap((person) => {
      const credits = records.map((r) => graph.edgeByKey.get(`${person.key}-${r.key}`));
      const first = credits.findIndex(Boolean),
        last = credits.findLastIndex(Boolean);
      return first < 0
        ? []
        : [
            {
              person,
              first,
              count: credits.filter(Boolean).length,
              cells: records.map((record, i) => ({
                record,
                credit: credits[i],
                left: i > first && i <= last,
                right: i >= first && i < last,
              })),
            },
          ];
    });
  // Who came first is on top, so the tapes step down from left to right.
  rows.sort((a, b) => a.first - b.first || b.count - a.count || a.person.name.localeCompare(b.person.name));
  // A band can be here without a row, because the story names it but none of its records.
  const bands = graph.nodes
    .map((band) => ({
      band,
      members: graph.edges.filter((e) => !e.link && !e.near && e.to === band).map((e) => e.artist),
    }))
    .filter((b) => b.members.length);
  return { records, rows, bands };
}
