// The whole map: who is joined to whom, and where the dots go.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whole } from '../src/whole.ts';

const on = (albumId: number, main: number[], others: number[] = []) => [
  ...main.map((artistId) => ({ artistId, albumId, main: true })),
  ...others.map((artistId) => ({ artistId, albumId, main: false })),
];
const map = (links: ReturnType<typeof on>, members: { bandId: number; memberId: number }[] = []) =>
  whole({ artists: Array.from({ length: 400 }, (_, i) => ({ id: i, name: `A${i}` })), links, members }, 50);

test('acts are joined by a shared record, person or member, and the rest stay loose', () => {
  // 1 and 2 share a record, 2 and 3 a guest (90), 3 and 4 a member (91). 5 and 6 only have each other. 7 is alone.
  const m = map(
    [
      ...on(10, [1, 2]),
      ...on(11, [2], [90]),
      ...on(12, [3], [90, 91]),
      ...on(13, [4]),
      ...on(14, [5, 6]),
      ...on(15, [7]),
    ],
    [{ bandId: 4, memberId: 91 }],
  );
  const name = (i: number) => m.acts[i]![1];
  assert.deepEqual(m.lines.map((l) => l.map(name).sort().join('-')).sort(), ['A1-A2', 'A2-A3', 'A3-A4', 'A5-A6']);
  assert.equal(m.connected, 4);
  assert.deepEqual(
    m.acts
      .filter((a) => a[5])
      .map((a) => a[1])
      .sort(),
    ['A1', 'A2', 'A3', 'A4'],
  );
  assert.deepEqual(m.acts[0]!.slice(0, 3), [2, 'A2', 2]); // the most records first
});

test('a guest spot counts as a record, like on the page of the act', () => {
  assert.deepEqual(
    map([...on(1, [1]), ...on(2, [2], [1]), ...on(3, [3], [90])]).acts.map((a) => [a[0], a[2]]),
    [
      [1, 2],
      [2, 1],
      [3, 1],
    ],
  ); // 90 has no record, so no dot
});

test('loose acts go around the connected group without covering each other', () => {
  const links = Array.from({ length: 30 }, (_, i) => on(i, [i, i + 1])).flat();
  for (let i = 100; i < 380; i++) links.push(...on(i, [i]));
  const m = map(links);
  const gap = (a: (typeof m.acts)[number], b: (typeof m.acts)[number]) => Math.hypot(a[3] - b[3], a[4] - b[4]);
  const inside = m.acts.filter((a) => a[5]),
    loose = m.acts.filter((a) => !a[5]);
  for (const a of loose)
    for (const b of [...loose, ...inside]) if (a !== b) assert.ok(gap(a, b) > 7, `${a[1]} covers ${b[1]}`);
});
