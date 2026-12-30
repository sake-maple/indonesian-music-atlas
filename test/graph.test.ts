// How the site turns one part of the atlas into dots and lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fan, inSteps, layOut, type Dot } from '../web/src/map.ts';
import { buildGraph, listen } from '../web/src/graph.ts';
import { keys, parts, stories } from '../web/src/stories.ts';

test('dots and lines keep what the server knows about the whole atlas', () => {
  const g = buildGraph({
    albums: [{ id: 1, title: 'Satu', year: 1989, versions: [1, 6] }],
    artists: [{ id: 1, name: 'Ana', type: 'band', links: 2 }, { id: 3, name: 'Citra', type: 'person', links: 3 }, { id: 5, name: 'Eko', type: 'person', links: 1 }],
    links: [{ artistId: 1, albumId: 1, main: true, track: false, roles: [], verified: true, edition: null }],
    members: [{ bandId: 1, memberId: 3 }],
  });
  assert.equal(g.albumOf.get(6), 1);
  assert.deepEqual([...g.edgeByKey.keys()], ['a1-r1', 'a3-a1']);
  assert.deepEqual(g.nodes.map((n) => [n.key, n.degree, n.minor]), [['r1', 1, false], ['a1', 2, false], ['a3', 3, false], ['a5', 1, true]]);
});

test('listening searches use the first song or language of a title', () => {
  const words = (artist: string, title?: string) => listen(artist, title).map((s) => decodeURIComponent(s.url.split(/search\/|query=/)[1]!));
  assert.deepEqual(words('Sore', 'Centralismo'), ['Sore Centralismo', 'Sore Centralismo']);
  assert.equal(words('Koes Plus', 'Ketabo / Ampar Ampar Pisang')[0], 'Koes Plus Ketabo');
  assert.equal(words('', 'Twee Kwartetten = Deux Quatuors')[0], 'Twee Kwartetten'); // a compilation has no main artist
  assert.equal(words('Reed/Mason')[0], 'Reed Mason'); // a slash would break Spotify's address
  assert.match(listen('R&B? #1')[1]!.url, /R%26B%3F%20%231$/);
});

test('every story reads as text with links, and fits on one map', () => {
  assert.deepEqual(parts('By [Sore](a3609750) in [2005](r5224981).').map((p) => [p.text, p.type, p.id]), [['By ', 'artist', 0], ['Sore', 'artist', 3609750], [' in ', 'artist', 0], ['2005', 'release', 5224981], ['.', 'artist', 0]]);
  assert.equal(new Set(stories.map((s) => s.slug)).size, stories.length);
  for (const s of stories) {
    assert.ok(keys(s).length > 1 && keys(s).length <= 30, s.slug);
    assert.doesNotMatch(s.text.flatMap(parts).map((p) => p.text).join(''), /[[\]]|\]\(/, s.slug); // a mistyped link
  }
});

test('no dot sits on a line between two others, and dots already on the map stay put', () => {
  // Two records that share three people, each record with four more of its own.
  const dot = (r: number) => ({ r, n: { minor: false } }) as Dot;
  const records = [dot(24), dot(24)], shared = [dot(13), dot(13), dot(13)], own = records.map(() => [dot(13), dot(13), dot(7), dot(7)]);
  const dots = [...records, ...shared, ...own.flat()];
  const lines = records.flatMap((r, i) => [...shared, ...own[i]!].map((d): [Dot, Dot] => [d, r]));
  const covered = () => lines.flatMap(([a, b]) => dots.filter((d) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = ((d.x - a.x) * dx + (d.y - a.y) * dy) / (dx * dx + dy * dy);
    return d !== a && d !== b && t > 0 && t < 1 && Math.hypot(d.x - a.x - t * dx, d.y - a.y - t * dy) < d.r;
  }));
  // Start with a person right on a line, where the forces alone would leave it.
  records[0]!.fx = -200; records[1]!.fx = 200; shared[0]!.fx = 0; for (const d of [...records, shared[0]!]) d.fy = 0;
  layOut(dots, lines, true);
  assert.equal(covered().length, 0);
  assert.deepEqual([records[0]!.x, records[1]!.x, shared[0]!.x, shared[0]!.y], [-200, 200, 0, 0]);
});

/** A record by artist 1, with one more person per year given: null is on the record itself, a number a later edition. */
const record = (years: (number | null)[], members: { bandId: number; memberId: number }[] = []) => {
  const graph = buildGraph({
    albums: [{ id: 1, title: 'Satu', year: 1977, versions: [1] }], members,
    artists: [null, ...years].map((_, i) => ({ id: i + 1, name: `Orang ${i + 1}`, type: 'act' as const, links: 2 })),
    links: [null, ...years].map((edition, i) => ({ artistId: i + 1, albumId: 1, main: i === 0, track: false, roles: [], verified: true, edition })),
  });
  return { graph, dots: graph.nodes.map((n) => ({ n, r: 13, x: 0, y: 0 }) as Dot) };
};

test('a record has its own credits on the left and those from later editions on the right', () => {
  const { graph, dots } = record([null, 2024, 1990]), side = (left: boolean) => dots.filter((d) => (left ? d.x < 0 : d.x > 0)).map((d) => d.n.id);
  assert.ok(fan(dots, graph.edges, 'r1'));
  assert.deepEqual([side(true), side(false)], [[1, 2], [3, 4]]);
  const all = record([null, null, null]);
  assert.ok(fan(all.dots, all.graph.edges, 'r1'));
  assert.equal(all.dots.filter((d) => d.x < 0).length, 2); // no later editions: half on each side
  // Not for a crowd, nor for a band with its own member, whose line would run behind the others.
  const crowd = record(Array(30).fill(null)), band = record([null], [{ bandId: 1, memberId: 2 }]);
  assert.ok(!fan(crowd.dots, crowd.graph.edges, 'r1') && !fan(band.dots, band.graph.edges, 'r1'));
});

test('a route runs from left to right, and turns back on a second row', () => {
  const { dots } = record(Array(9).fill(null)), route = dots.map((d) => d.n.key);
  assert.ok(inSteps(dots, route));
  const x = dots.map((d) => d.x);
  assert.ok(x.slice(1, 8).every((v, i) => v > x[i]!) && x[8] === x[7] && x[9]! < x[8]!);
  assert.ok(!inSteps(dots, route.slice(1))); // somebody who isn't on the route
});
