// How the site turns one part of the atlas into dots and lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chart } from '../web/src/map/chart.ts';
import { dots, placer, ROUNDS } from '../web/src/map/rounds.ts';
import { square } from '../web/src/map/whole.ts';
import { shelf } from '../web/src/map/shelf.ts';
import { buildGraph } from '../web/src/map/graph.ts';
import type { Credit } from '../web/src/lib/api.ts';
import { editions, hop, linkRoles, listen, medium, part, roles, songs, twins } from '../web/src/lib/credits.ts';
import { indonesian } from '../web/src/lib/indonesian.ts';
import { keys, parts, stories } from '../web/src/lib/stories.ts';
import { WORDS } from '../web/src/lib/language.ts';

test('a part of the atlas becomes nodes and links', () => {
  const g = buildGraph({
    albums: [{ id: 1, title: 'Satu', year: 1989, versions: [1, 6] }],
    artists: [
      { id: 1, name: 'Ana', type: 'band', links: 2 },
      { id: 3, name: 'Citra', type: 'person', links: 3 },
      { id: 5, name: 'Eko', type: 'person', links: 1 },
    ],
    links: [{ artistId: 1, albumId: 1, main: true, track: false, roles: [], verified: true, edition: null }],
    members: [{ bandId: 1, memberId: 3 }],
  });
  assert.equal(g.albumOf.get(6), 1);
  assert.deepEqual([...g.edgeByKey.keys()], ['a1-r1', 'a3-a1']);
  assert.deepEqual(
    g.nodes.map((n) => [n.key, n.links.length]),
    [
      ['r1', 1],
      ['a1', 2],
      ['a3', 1],
      ['a5', 0],
    ],
  );
});

test('listening searches use the first song or language of a title', () => {
  const words = (artist: string, title?: string) =>
    listen(artist, title).map((s) => decodeURIComponent(s.url.split(/search\/|query=/)[1]!));
  assert.deepEqual(words('Sore', 'Centralismo'), ['Sore Centralismo', 'Sore Centralismo']);
  assert.equal(words('Koes Plus', 'Ketabo / Ampar Ampar Pisang')[0], 'Koes Plus Ketabo');
  assert.equal(words('', 'Twee Kwartetten = Deux Quatuors')[0], 'Twee Kwartetten'); // a compilation has no main artist
  assert.equal(words('Reed/Mason')[0], 'Reed Mason'); // a slash would break Spotify's address
  assert.match(listen('R&B? #1')[1]!.url, /R%26B%3F%20%231$/);
});

test('every story reads as text with links, and fits in one chart', () => {
  assert.deepEqual(
    parts('By [Sore](a3609750) in [2005](r5224981).').map((p) => [p.text, p.type, p.id]),
    [
      ['By ', 'artist', 0],
      ['Sore', 'artist', 3609750],
      [' in ', 'artist', 0],
      ['2005', 'release', 5224981],
      ['.', 'artist', 0],
    ],
  );
  assert.equal(new Set(stories.map((s) => s.slug)).size, stories.length);
  for (const s of stories) {
    assert.ok(keys(s).length > 1 && keys(s).length <= 30, s.slug);
    assert.deepEqual(keys(s.id).sort(), keys(s).sort(), `${s.slug} has other links in Indonesian`);
    assert.equal(s.id.text.length, s.text.length, s.slug);
    assert.doesNotMatch(
      [...s.text, ...s.id.text]
        .flatMap(parts)
        .map((p) => p.text)
        .join(''),
      /[[\]]|\]\(/,
      s.slug,
    ); // a mistyped link
  }
});

test('the index says which square of the whole map an act is in', () => {
  const act = (x: number, y: number) => [1, 'Act', 1, x, y, 1] as [number, string, number, number, number, 1];
  const acts = [act(-800, -600), act(800, 600), act(0, 0), act(-601, 599), act(799, -600)];
  assert.deepEqual(acts.map(square(acts)), ['A1', 'H6', 'E4', 'A6', 'H1']);
  assert.equal(square([act(5, 5)])(act(5, 5)), 'A1');
});

test('a record has the colour of the most an act did on it', () => {
  assert.deepEqual(
    [['credit', 'main'], ['credit', 'track'], ['credit']].map((kinds) =>
      part(kinds.map((kind) => ({ kind: kind as Credit['kind'] }))),
    ),
    ['main', 'track', 'credit'],
  );
});

test('a route reads as one sentence in both directions', () => {
  const link = (more: object) => ({
    artistId: 1,
    albumId: 1,
    main: false,
    track: false,
    roles: [],
    verified: true,
    edition: null,
    ...more,
  });
  assert.deepEqual(
    [true, false].map((way) => hop(null, way)),
    ['is or was a member of', 'has or had as a member'],
  );
  assert.deepEqual(
    [true, false].map((way) => hop(link({ main: true }), way)),
    ['released', 'released by'],
  );
  assert.deepEqual(
    [true, false].map((way) => hop(link({ roles: ['Bass', 'Performer', 'Drums'] }), way)),
    ['played bass and drums on', 'with bass and drums by'],
  );
  assert.deepEqual(
    [true, false].map((way) => hop(link({ roles: ['Composed By', 'Music By', 'Vocals', 'Guitar', 'Bass'] }), way)),
    ['wrote music, sang, and played guitar and bass on', 'with music, vocals, guitar and bass by'],
  );
  assert.equal(hop(link({ roles: ['Vocals', 'Zither', 'A&R'] }), true), 'sang and is credited with zither and A&R on');
  assert.deepEqual(
    [true, false].map((way) => hop(link({ track: true }), way)),
    ['performed on', 'with a performance by'],
  );
  assert.equal(hop(link({ roles: ['Vocals', 'Arranged By'] }), false), 'with vocals and arrangements by');
  assert.equal(hop(link({ roles: ['Created By'] }), false), 'with creative work by');
  assert.deepEqual(
    ['Leader', 'Remastered By', 'Concept By'].map((role) => hop(link({ roles: [role] }), true)),
    ['led the band on', 'did the remastering on', 'is credited with concept on'],
  );
  assert.deepEqual(
    [true, false].map((way) =>
      hop(link({ roles: ['Composed By', 'Vocals', 'Electric Guitar', 'Bass'] }), way, WORDS.id),
    ),
    [
      'menulis musik, bernyanyi, serta bermain gitar elektrik dan bas di',
      'dengan kredit musik, vokal, gitar elektrik, dan bas untuk',
    ],
  );
  assert.equal(
    hop(link({ roles: ['Backing Vocals', 'Mixed By'] }), true, WORDS.id),
    'mengisi vokal latar dan mengerjakan mixing di',
  );
});

test('roles read as words, with what matters most first', () => {
  const credit = (
    kind: Credit['kind'],
    role: string | null = null,
    tracks: string | null = null,
    roleDetail: string | null = null,
  ): Credit => ({ creditedAs: '', kind, role, roleDetail, tracks, verified: true });
  assert.equal(
    roles([credit('credit', 'Vocals'), credit('credit', 'Written-By'), credit('credit', 'Songwriter'), credit('main')]),
    'Main artist, vocals, songwriting',
  );
  assert.equal(
    roles([credit('track', null, 'A1'), credit('track', null, 'B2'), credit('credit', 'Guitar', null, 'Solo')]),
    'Track A1, track B2, guitar (Solo)',
  );
  assert.equal(roles(['1', '2', '3', '4'].map((t) => credit('track', null, t))), 'Several tracks');
  assert.equal(
    roles(
      [
        credit('track', null, 'A1'),
        ...['Electric Guitar', 'Backing Vocals', 'Mixed By', 'Rebab'].map((r) => credit('credit', r)),
      ],
      indonesian,
    ),
    'Lagu A1, gitar elektrik, vokal latar, mixing, rebab',
  );
  const link = (more: object) => ({
    artistId: 1,
    albumId: 1,
    main: false,
    track: false,
    roles: [],
    verified: true,
    edition: null,
    ...more,
  });
  assert.deepEqual(
    [
      linkRoles(link({ main: true, roles: ['Mixed By', 'Drum'] }), 2),
      linkRoles(link({ track: true })),
      linkRoles(link({})),
    ],
    ['Main artist, mixing', 'Track artist', 'Role unknown'],
  );
});

test('of two names for one person, the one further down says so', () => {
  const order = [
    { id: 9, name: 'Chrisye' },
    { id: 2, name: 'Hutauruk' },
    { id: 5, name: 'Rahadi' },
  ];
  assert.deepEqual(
    [
      ...twins(
        [
          { a: 5, b: 9, alias: true },
          { a: 2, b: 77, alias: false },
        ],
        order,
      ),
    ],
    [[5, { id: 9, name: 'Chrisye', alias: true }]],
  );
});

test('the editions of a record run from old to new, with who came in at each', () => {
  const version = (id: number, year: number | null) => ({ id, year, country: 'Indonesia', formats: ['CD, Album'] });
  const person = (id: number, edition: number | null) => ({
    id,
    name: `Orang ${id}`,
    link: { artistId: id, albumId: 1, main: false, track: false, roles: [], verified: true, edition },
  });
  const all = editions({ ...version(1, 1990), versions: [version(2, null), version(3, 1977), version(4, 1990)] }, [
    person(5, null),
    person(6, 1990),
  ]);
  assert.deepEqual(
    all.map((e) => [e.year, e.versions.map((v) => v.id), e.people.map((p) => p.id)]),
    [
      [1977, [3], []],
      [1990, [1, 4], [6]],
      [null, [2], []],
    ],
  );
  assert.deepEqual([['Cassette, Album'], ['Box Set'], []].map(medium), ['cassette', 'release', 'release']);
});

test('each song has who sings and who writes it, and unclear credits are left out', () => {
  const credit = (name: string, role: string | null, tracks: string | null): Credit => ({
    name,
    creditedAs: name,
    kind: role ? 'credit' : 'track',
    role,
    roleDetail: null,
    tracks,
    verified: true,
  });
  const table = (list: [string, string][], ...credits: Credit[]) =>
    songs({ songs: list, credits }).map(
      (s) =>
        [s.title, ...[s.by, s.sings, s.writes].map((l) => l.map((c) => c.name).join('+'))].join('|') +
        (s.heading ? '#' : ''),
    );
  const side: [string, string][] = [
    ['', 'Side A'],
    ['A1', 'Satu'],
    ['A2', 'Dua, Lagi'],
    ['B1', 'Tiga'],
  ];
  assert.deepEqual(
    table(
      side,
      credit('Ana', 'Lead Vocals', 'A1 to B1'),
      credit('Ana', 'Vocals', 'A1'),
      credit('Budi', 'Written-By', 'A1, B1'),
      credit('Budi', 'Lyrics By', 'A2 & B1'),
      credit('Citra', 'Backing Vocals', 'A1'),
      credit('Dewi', 'Vocals', null),
      credit('Eko', null, 'B1'),
      credit('Fajar', 'Vocals', '2'),
    ),
    ['Side A|||#', 'Satu||Ana|Budi', 'Dua, Lagi||Ana|Budi', 'Tiga|Eko|Ana|Budi'],
  );
  assert.deepEqual(
    table(
      [
        ['', 'Satu'],
        ['', 'Dua, Lagi'],
      ],
      credit('Ana', 'Rap', 'Dua, Lagi'),
    ),
    ['Satu|||', 'Dua, Lagi||Ana|'],
  ); // no numbers at all
  assert.deepEqual(
    table(
      [
        ['1', 'Satu'],
        ['2', 'Dua'],
        ['1', 'Tiga'],
      ],
      credit('Ana', 'Vocals', '1'),
      credit('Ana', 'Vocals', '02'),
    ),
    ['Satu|||', 'Dua||Ana|', 'Tiga|||'],
  ); // two discs
});

test('a story chart runs from old to new, and a tape runs on past records without a credit', () => {
  const album = (id: number, year: number | null) => ({ id, title: `Album ${id}`, year, versions: [id] });
  const link = (artistId: number, albumId: number) => ({
    artistId,
    albumId,
    main: true,
    track: false,
    roles: [],
    verified: true,
    edition: null,
  });
  const artist = (id: number, name: string) => ({ id, name, type: 'act' as const, links: 1 });
  const { records, rows, bands } = chart(
    buildGraph({
      albums: [album(3, null), album(2, 1999), album(1, 1977)],
      artists: [artist(8, 'Later'), artist(9, 'Both'), artist(7, 'Nothing here')],
      links: [link(8, 2), link(9, 1), link(9, 3)],
      members: [{ bandId: 7, memberId: 9 }],
      near: [[8, 9]],
    }),
  );
  assert.deepEqual(
    bands.map((b) => [b.band.name, b.members.map((m) => m.name)]),
    [['Nothing here', ['Both']]],
  ); // a band without a credit still shows
  assert.deepEqual(
    records.map((r) => r.id),
    [1, 2, 3],
  );
  assert.deepEqual(
    rows.map((r) => r.person.name),
    ['Both', 'Later'],
  );
  assert.deepEqual(
    rows[0]!.cells.map((c) => [!!c.credit, c.left, c.right]),
    [
      [true, false, true],
      [false, true, true],
      [true, true, false],
    ],
  );
  assert.deepEqual(
    rows[1]!.cells.map((c) => [!!c.credit, c.left, c.right]),
    [
      [false, false, false],
      [true, false, false],
      [false, false, false],
    ],
  );
});

test('linked acts stand close together on the shelf, and the rest at the end', () => {
  const acts = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `Act ${id}`, records: 7 - id }));
  const graph = buildGraph({
    albums: [],
    artists: acts.map((a) => ({ ...a, type: 'act' as const, links: 1 })),
    links: [],
    members: [{ bandId: 1, memberId: 6 }],
    near: [
      [1, 5],
      [5, 3],
      [1, 6],
    ],
  });
  const { tapes, arcs, total } = shelf(acts, graph.edges);
  assert.equal(arcs.length, 3); // a band and its member get one arc, not two
  assert.ok(arcs.every((a) => a.to - a.from === 1 && a.high <= 100)); // 6, 1, 5, 3: every arc goes to a neighbour
  assert.deepEqual(
    [arcs.filter((a) => a.member).length, tapes.slice(4).map((t) => t.id), tapes.filter((t) => t.linked).length],
    [1, [2, 4], 4],
  );
  assert.ok(Math.abs(tapes.at(-1)!.at + tapes.at(-1)!.size / 2 - total) < 1e-9);
  assert.deepEqual(shelf(acts.slice(1, 2), graph.edges).arcs, []);
});

test('the search that is played back has a dot for everything it found, inside the picture', () => {
  for (const [width, height, wide] of [
    [268, 600, false],
    [1256, 400, true],
  ] as const) {
    const found = dots(placer(width, height, wide));
    assert.deepEqual(
      found.map((f) => f.length),
      ROUNDS.map((r) => r.people + r.records),
    );
    assert.ok(found.flat().every(({ x, y }) => x > 0 && x < width && y > 0 && y < height));
  }
});
