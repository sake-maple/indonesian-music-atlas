// How the site turns one part of the atlas into dots and lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columns, layOut, type Dot } from '../web/src/map/map.ts';
import { chart } from '../web/src/map/chart.ts';
import { buildGraph } from '../web/src/map/graph.ts';
import type { Credit } from '../web/src/lib/api.ts';
import { hop, listen, songs } from '../web/src/lib/credits.ts';
import { keys, parts, stories } from '../web/src/lib/stories.ts';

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

test('no dot sits on a line between two others, and fixed dots stay put', () => {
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
  assert.ok(columns(dots, graph.edges, 'r1'));
  assert.deepEqual([side(true), side(false)], [[1, 2], [3, 4]]);
  const all = record([null, null, null]);
  assert.ok(columns(all.dots, all.graph.edges, 'r1'));
  assert.equal(all.dots.filter((d) => d.x < 0).length, 2); // no later editions: half on each side
  // Too many later credits for one side are split over both, and more than 52 people don't fit at all.
  const many = record(Array(30).fill(2024)), crowd = record(Array(60).fill(null));
  assert.ok(columns(many.dots, many.graph.edges, 'r1') && !columns(crowd.dots, crowd.graph.edges, 'r1'));
  assert.equal(many.dots.filter((d) => d.x > 0).length, 15);
});

test('an act has its records from old to new, then its members', () => {
  const graph = buildGraph({
    albums: [[1, null], [2, 1999], [3, 1977]].map(([id, year]) => ({ id: id!, title: `Album ${id}`, year: year!, versions: [id!] })),
    artists: [1, 2].map((id) => ({ id, name: `Orang ${id}`, type: 'act' as const, links: 2 })), members: [{ bandId: 1, memberId: 2 }],
    links: [[1, 1], [1, 2], [1, 3], [2, 3]].map(([artistId, albumId]) => ({ artistId: artistId!, albumId: albumId!, main: true, track: false, roles: [], verified: true, edition: null })),
  }), dots = graph.nodes.map((n) => ({ n, r: 13, x: 0, y: 0 }) as Dot);
  assert.ok(columns(dots, graph.edges, 'a1')); // the member's own credit doesn't matter here
  assert.deepEqual(dots.filter((d) => d.x).sort((a, b) => a.x - b.x || a.y - b.y).map((d) => d.n.key), ['r3', 'r2', 'r1', 'a2']);
});

test('a route reads as one sentence in both directions', () => {
  const link = (more: object) => ({ artistId: 1, albumId: 1, main: false, track: false, roles: [], verified: true, edition: null, ...more });
  assert.deepEqual([true, false].map((way) => hop(null, way)), ['is or was a member of', 'has or had as a member']);
  assert.deepEqual([true, false].map((way) => hop(link({ main: true }), way)), ['released', 'released by']);
  assert.deepEqual([true, false].map((way) => hop(link({ roles: ['Bass', 'Performer', 'Drums'] }), way)), ['is credited with Bass, Drums on', 'with Bass, Drums by']);
  assert.deepEqual([true, false].map((way) => hop(link({ track: true }), way)), ['performed on', 'with a performance by']);
  assert.equal(hop(link({ roles: ['Vocals', 'Arranged By'] }), false), 'with Vocals, Arranged By');
});

test('each song has who sings and who writes it, and unclear credits are left out', () => {
  const credit = (name: string, role: string | null, tracks: string | null): Credit => ({ name, creditedAs: name, kind: role ? 'credit' : 'track', role, roleDetail: null, tracks, verified: true });
  const table = (list: [string, string][], ...credits: Credit[]) => songs({ songs: list, credits }).map((s) => [s.title, ...[s.by, s.sings, s.writes].map((l) => l.map((c) => c.name).join('+'))].join('|') + (s.heading ? '#' : ''));
  const side: [string, string][] = [['', 'Side A'], ['A1', 'Satu'], ['A2', 'Dua, Lagi'], ['B1', 'Tiga']];
  assert.deepEqual(table(side, credit('Ana', 'Lead Vocals', 'A1 to B1'), credit('Ana', 'Vocals', 'A1'), credit('Budi', 'Written-By', 'A1, B1'), credit('Budi', 'Lyrics By', 'A2 & B1'),
    credit('Citra', 'Backing Vocals', 'A1'), credit('Dewi', 'Vocals', null), credit('Eko', null, 'B1'), credit('Fajar', 'Vocals', '2')),
  ['Side A|||#', 'Satu||Ana|Budi', 'Dua, Lagi||Ana|Budi', 'Tiga|Eko|Ana|Budi']);
  assert.deepEqual(table([['', 'Satu'], ['', 'Dua, Lagi']], credit('Ana', 'Rap', 'Dua, Lagi')), ['Satu|||', 'Dua, Lagi||Ana|']); // no numbers at all
  assert.deepEqual(table([['1', 'Satu'], ['2', 'Dua'], ['1', 'Tiga']], credit('Ana', 'Vocals', '1'), credit('Ana', 'Vocals', '02')), ['Satu|||', 'Dua||Ana|', 'Tiga|||']); // two discs
});

test('a story chart runs from old to new, and a tape runs on past records without a credit', () => {
  const album = (id: number, year: number | null) => ({ id, title: `Album ${id}`, year, versions: [id] });
  const link = (artistId: number, albumId: number) => ({ artistId, albumId, main: true, track: false, roles: [], verified: true, edition: null });
  const artist = (id: number, name: string) => ({ id, name, type: 'act' as const, links: 1 });
  const { records, rows } = chart(buildGraph({ albums: [album(3, null), album(2, 1999), album(1, 1977)], artists: [artist(8, 'Later'), artist(9, 'Both'), artist(7, 'Nothing here')], links: [link(8, 2), link(9, 1), link(9, 3)], members: [] }));
  assert.deepEqual(records.map((r) => r.id), [1, 2, 3]);
  assert.deepEqual(rows.map((r) => r.person.name), ['Both', 'Later']);
  assert.deepEqual(rows[0]!.cells.map((c) => [!!c.credit, c.left, c.right]), [[true, false, true], [false, true, true], [true, true, false]]);
  assert.deepEqual(rows[1]!.cells.map((c) => [!!c.credit, c.left, c.right]), [[false, false, false], [true, false, false], [false, false, false]]);
});
