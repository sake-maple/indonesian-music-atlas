// What is new since the data before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { perCassette } from '../web/src/map/decades.ts';
import { findNews, tease, type Album, type Credit } from '../src/news.ts';

let last = 0;
/** A record. On it: an act's number for its main artist, or a number with the song it is on. */
function album(
  year: number | null,
  main: number[],
  guests: (number | [number, string])[] = [],
  various = false,
): Album {
  const credit = (artistId: number, kind: Credit['kind'], tracks: string | null): Credit => ({
    artistId,
    name: `Act ${artistId}`,
    kind,
    role: kind === 'main' ? null : 'Bass',
    tracks,
  });
  const id = ++last;
  return {
    id,
    title: `Album ${id}`,
    year,
    various,
    credits: [
      ...main.map((m) => credit(m, 'main', null)),
      ...guests.map((g) => (typeof g === 'number' ? credit(g, 'credit', null) : credit(g[0], 'credit', g[1]))),
    ],
  };
}
const news = (before: Album[], fresh: Album[], more: Partial<Parameters<typeof findNews>[0]> = {}) =>
  findNews({ month: '2027-01', before, fresh, members: [], same: [], editions: 0, ...more });
const pairs = (found: ReturnType<typeof news>) => found.pairs.map((p) => [p.act.id, p.other.id, p.between]);

test('a record is by a new act, by one that was here, or a compilation', () => {
  const found = news(
    [album(1980, [1])],
    [album(2020, [1]), album(1975, [2, 1]), album(1990, [3], [], true), album(null, [2])],
  );
  assert.deepEqual(
    found.records.map((r) => [r.year, r.kind, r.by]),
    [
      [2020, 'known', 'Act 1'],
      [1990, 'various', 'Various artists'],
      [1975, 'new', 'Act 2, Act 1'],
      [null, 'new', 'Act 2'],
    ],
  );
  assert.deepEqual(found.acts, [{ id: 2, name: 'Act 2', year: 1975 }]); // the year of the first record that has one
});

test('a new connection says how many acts were between the two', () => {
  const before = [album(1980, [1], [2]), album(1981, [2], [3]), album(1982, [3], [4]), album(1983, [9])];
  assert.deepEqual(pairs(news(before, [album(2000, [1], [2])])), []); // they had met
  assert.deepEqual(pairs(news(before, [album(2000, [1], [3])])), [[1, 3, 1]]);
  assert.deepEqual(pairs(news(before, [album(2000, [1], [4])])), [[1, 4, 2]]);
  assert.deepEqual(pairs(news(before, [album(2000, [1], [9])])), [[1, 9, null]]);
  assert.deepEqual(pairs(news(before, [album(2000, [1], [8])])), []); // 8 is new, so it couldn't have met anybody
  assert.deepEqual(pairs(news(before, [album(2000, [1], [4], true)])), []); // a compilation
  assert.deepEqual(pairs(news(before, [album(2000, [1], [4])], { same: [[4, 1]] })), []); // maybe one person
  assert.deepEqual(pairs(news(before, [album(2000, [1], [4])], { members: [{ bandId: 1, memberId: 3 }] })), [
    [1, 4, 1],
  ]);
  assert.equal(news(before, [album(2000, [1], [3]), album(2001, [3], [1])]).pairCount, 1); // the same two, both ways
});

test('before, guests on different songs of a record had not met, as in Connect', () => {
  const guests = (a: string, b: string) => [
    album(
      1980,
      [1],
      [
        [2, a],
        [3, b],
      ],
    ),
    album(1981, [2]),
    album(1982, [3]),
  ];
  const now = [album(2000, [2], [3])];
  assert.deepEqual(pairs(news(guests('A1', 'B1'), now)), [[2, 3, 1]]); // through the main artist
  assert.deepEqual(pairs(news(guests('A1', 'A1'), now)), []);
});

test('the opening page gets the counts and a record from each of the latest decades', () => {
  const found = news(
    [album(1980, [1])],
    [album(2026, [2]), album(2024, [1]), album(2011, [3]), album(1999, [4], [], true), album(null, [1])],
  );
  const { tapes, ...counts } = tease(found);
  assert.deepEqual(counts, { month: '2027-01', records: 5, acts: 2, recent: 1 });
  assert.deepEqual(
    tapes.map((t) => t.year),
    [2024, 2011], // an act people can know goes first, and no compilations
  );
});

test('loud records are marked, and are only shown first when there is nothing else', () => {
  const loud = (a: Album): Album => ({ ...a, styles: ['Punk', 'Goregrind'] }),
    before = [album(1980, [1], [2]), album(1981, [2], [3]), album(1982, [4], [2])];
  const fresh = [loud(album(2026, [1], [3])), loud(album(2026, [5])), loud(album(2026, [6])), album(2025, [6])];
  const found = news(before, [...fresh, album(1999, [1], [4])]);
  assert.deepEqual(
    found.records.map((r) => [r.year, !!r.loud]),
    [
      [2026, true],
      [2026, true],
      [2026, true],
      [2025, false],
      [1999, false],
    ],
  );
  assert.deepEqual(
    found.acts.map((a) => [a.id, !!a.loud]),
    [
      [5, true],
      [6, false], // one of its two records isn't
    ],
  );
  assert.deepEqual([pairs(found), found.pairCount], [[[1, 4, 1]], 2]);
  assert.deepEqual(pairs(news(before, fresh)), [[1, 3, 1]]);
  assert.deepEqual(
    tease(found).tapes.map((t) => t.year),
    [2025, 1999],
  );
});

test('in a month with many records, one cassette stands for several', () => {
  assert.deepEqual([1, 60, 61, 120, 121, 503, 601].map(perCassette), [1, 1, 2, 2, 5, 10, 20]);
});
