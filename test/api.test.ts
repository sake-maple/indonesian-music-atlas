// Needs PostgreSQL running locally. Uses its own throwaway database, never the real one.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { buildApi } from '../src/api.ts';
import { readMap } from '../src/queries.ts';
import { shareSong } from '../src/route.ts';
import { whole } from '../src/whole.ts';

const NAME = 'indonesian_music_atlas_test';
const admin = new pg.Client('postgres://localhost/postgres');
const db = new pg.Pool({ connectionString: `postgres://localhost/${NAME}` });
db.on('error', () => {}); // the forced cleanup below can cut off a connection that is still closing
const app = buildApi(db);

before(async () => {
  await admin.connect();
  await admin.query(`drop database if exists ${NAME}`);
  await admin.query(`create database ${NAME}`);
  await db.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  // Ana -1- Budi -2- Citra(+alias) -3- Dewi. Eko is alone on 4. 5 is not used. 6 is another version of 1.
  await db.query(`
    insert into artists (id, name, flag) values (1,'Ana (8)',null),(2,'Budi Narottama',null),(3,'Citra',null),(4,'Dewi',null),(5,'Eko',null),
      (6,'Citra Lama',null),(8,'Various','placeholder');
    insert into artist_aliases values (6,3);
    insert into labels values (1,'Label'),(2,'Aksara');
    insert into name_variations values (2,'Boedi N'),(6,'C. Lama');
    insert into discogs_aliases values (4,1,'Ana (8)'),(4,88,'Dewi Solo (3)'),(3,6,'Citra Lama');
    insert into possible_duplicates values (2,4,'similar spelling');
    insert into source values ('2026-12');
    update artists set is_band = true where id = 1;
    update artists set in_band = true where id = 3;
    insert into members values (1,6,'Citra Lama'),(1,3,'Citra'),(1,77,'Not Credited (2)');
    insert into releases (id, master_id, title, formats) values (1,10,'Satu','{CD}'),(2,null,'Dua','{CD}'),(3,null,'Tiga','{CD}'),(4,null,'Empat','{CD}'),(6,10,'Satu','{Cassette}');
    update releases set genres = '{Rock}', styles = '{Punk}', songs = '[["A1","Pagi"]]' where id = 1;
    update releases set genres = '{Pop,Rock}' where id = 6;
    insert into labels values (3,'Rekaman (2)'),(4,'Not On Label (Ana Self-released)');
    insert into release_labels select id, 1, 'AK' from releases;
    insert into release_labels values (1,3,'R'),(1,4,'none');
    insert into labels values (5,'Studio Satu (2)'),(6,'Studio Dua');
    insert into release_studios values (6,5),(3,5),(3,6);
    insert into credits (release_id, artist_id, credited_as, kind, role, verified) values
      (1,1,'Ana','main',null,true),(1,2,'Budi N.','credit','Drums',true),
      (2,8,'Various','main',null,true),(2,2,'Budi','track',null,true),(2,3,'Citra','credit',null,false),
      (3,6,'Citra Lama','credit','Vocals',true),(3,4,'Dewi','main',null,true),(3,null,'No Profile','credit','Photography',true),
      (4,8,'Various','main',null,true),(4,5,'Eko','credit','Bass',true)`);
  await db.query(await readFile(new URL('../db/prepare.sql', import.meta.url), 'utf8'));
});
after(async () => {
  await app.close();
  await db.end();
  // force: the Vercel entry point keeps its own connection open for a few seconds.
  await admin.query(`drop database if exists ${NAME} with (force)`);
  await admin.end();
});

const get = async (url: string) => {
  const r = await app.inject(url);
  return { status: r.statusCode, body: r.json() };
};

test('search finds partial, misspelled and alias names', async () => {
  const names = async (q: string) =>
    (await get(`/search?q=${encodeURIComponent(q)}`)).body.results.map((r: any) => `${r.type} ${r.id} ${r.name}`);
  assert.deepEqual(await names('bud'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Budi Narotama'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Citra Lama'), ['artist 3 Citra']);
  assert.deepEqual(await names('Boedi'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Satu'), ['release 1 Satu', 'studio 5 Studio Satu']);
  assert.equal((await names('a'))[0], 'artist 1 Ana');
  for (const q of ['Lima', 'Various', '%', "'"]) assert.deepEqual(await names(q), [], q);
});

test('artist details merge duplicate profiles', async () => {
  const { body } = await get('/artists/6');
  assert.deepEqual(
    [body.id, body.name, body.otherProfiles, body.releases.map((r: any) => r.id)],
    [3, 'Citra', ['Citra Lama'], [2, 3]],
  );
  assert.equal(body.releases[0].credits[0].verified, false);
  assert.deepEqual(
    (await get('/artists/1')).body.releases.map((r: any) => r.id),
    [1],
  );
});

test('Discogs aliases and possible duplicates are shown, not merged', async () => {
  const dewi = (await get('/artists/4')).body;
  assert.deepEqual(dewi.alsoKnownAs, [
    { id: 1, name: 'Ana' },
    { id: null, name: 'Dewi Solo' },
  ]);
  assert.deepEqual(dewi.possibleDuplicates, [{ id: 2, name: 'Budi Narottama', reason: 'similar spelling' }]);
  assert.deepEqual(
    (await get('/artists/2')).body.possibleDuplicates.map((d: any) => d.id),
    [4],
  );
  assert.deepEqual((await get('/artists/3')).body.alsoKnownAs, []);
  assert.deepEqual((await get('/duplicates')).body, {
    total: 1,
    pairs: [{ a: { id: 2, name: 'Budi Narottama' }, b: { id: 4, name: 'Dewi' }, reason: 'similar spelling' }],
  });
});

test('possible duplicates come in parts, the ones on the same record first, and can be searched by either name', async () => {
  await db.query(`insert into artists (id, name) select 7000 + n, case n when 150 then '100% Zebra' else 'Orang ' || lpad(n::text, 3, '0') end from generate_series(1, 240) n;
    insert into possible_duplicates select 7000 + n, 7120 + n, case n when 120 then 'same name, on the same record' else 'same name' end from generate_series(1, 120) n`);
  try {
    const one = (await get('/duplicates')).body,
      two = (await get('/duplicates?skip=100')).body;
    assert.deepEqual(
      [one.total, one.pairs.length, two.total, two.pairs.length, one.pairs[0].a.id],
      [121, 100, 121, 21, 7120],
    );
    assert.equal(new Set([...one.pairs, ...two.pairs].map((p: any) => p.a.id)).size, 121);
    assert.deepEqual((await get('/duplicates?skip=500')).body, { total: 121, pairs: [] });
    // The second name, in other capitals. "%" is a plain character, not "anything".
    for (const q of ['zEBRA', '100%25', '%20Zebra%20'])
      assert.deepEqual(
        (await get(`/duplicates?q=${q}`)).body.pairs.map((p: any) => p.b.id),
        [7150],
        q,
      );
    assert.equal((await get('/duplicates?q=nobody')).body.total, 0);
    assert.equal((await get('/duplicates?skip=-1')).status, 400);
  } finally {
    await db.query('delete from possible_duplicates where a_id > 7000; delete from artists where id > 7000');
  }
});

test('band members link both ways, once per person', async () => {
  assert.deepEqual((await get('/artists/1')).body.members, [
    { id: 3, name: 'Citra' },
    { id: null, name: 'Not Credited' },
  ]);
  assert.deepEqual((await get('/artists/3')).body.memberOf, [{ id: 1, name: 'Ana' }]);
});

test('release details list credits and other versions', async () => {
  const { body } = await get('/releases/1');
  assert.deepEqual(
    body.versions.map((v: any) => v.id),
    [6],
  );
  assert.deepEqual(body.songs, [['A1', 'Pagi']]);
  assert.deepEqual(
    body.credits.map((c: any) => [c.artistId, c.name, c.creditedAs]),
    [
      [1, 'Ana', 'Ana'],
      [2, 'Budi Narottama', 'Budi N.'],
    ],
  );
  assert.deepEqual(
    (await get('/releases/3')).body.credits.map((c: any) => c.artistId),
    [3, 4, null],
  );
  assert.equal((await get('/releases/2')).body.credits[0].artistId, null);
});

test('a record says which two names on any of its versions may be one person', async () => {
  const same = async (id: number) => (await get(`/releases/${id}`)).body.sameAs;
  assert.deepEqual(await same(3), []);
  await db.query(
    `insert into possible_duplicates values (1,2,'similar spelling'),(3,4,'similar spelling'); insert into discogs_aliases values (4,6,'Citra Lama')`,
  );
  try {
    assert.deepEqual(await same(6), [{ a: 1, b: 2, alias: false }]); // 6 is another version of 1
    assert.deepEqual(await same(3), [
      { a: 3, b: 4, alias: true },
      { a: 3, b: 4, alias: false },
    ]); // 6 was merged into 3
  } finally {
    await db.query(
      `delete from possible_duplicates where (a_id, b_id) in ((1,2),(3,4)); delete from discogs_aliases where (artist_id, alias_id) = (4,6)`,
    );
  }
});

test('route is the shortest path, through aliases, and marks unverified links', async () => {
  const { body } = await get('/route?from=2&to=4');
  assert.deepEqual(
    body.steps.map((s: any) => s.name),
    ['Budi Narottama', 'Dua', 'Citra', 'Tiga', 'Dewi'],
  );
  assert.deepEqual(
    body.steps.map((s: any) => s.nextVerified),
    [true, false, true, true, null],
  );
  assert.deepEqual(
    (await get('/route?from=6&to=3')).body.steps.map((s: any) => s.id),
    [3],
  );
  assert.deepEqual((await get('/route?from=1&to=5')).body.steps, []);
  assert.equal((await get('/route?from=1&to=2&skipCompilations=true')).body.steps.length, 3);
});

test('a route comes with its part of the map, or just the two ends', async () => {
  const part = async (q: string) => {
    const { body } = await get(`/route?${q}`);
    return [
      body.from.name,
      body.to.name,
      body.map.artists.map((a: any) => a.id),
      body.map.albums.map((a: any) => a.id),
    ];
  };
  assert.deepEqual(await part('from=6&to=4'), ['Citra', 'Dewi', [3, 4], [3]]);
  assert.deepEqual(await part('from=1&to=5'), ['Ana', 'Eko', [1, 5], []]);
});

test('route goes through band members, also when compilations are skipped', async () => {
  const names = async (q: string) => (await get(`/route?${q}`)).body.steps.map((s: any) => s.name);
  assert.deepEqual(await names('from=1&to=4'), ['Ana', 'Citra', 'Tiga', 'Dewi']);
  assert.deepEqual(await names('from=6&to=1'), ['Citra', 'Ana']);
  assert.deepEqual(await names('from=2&to=4&skipCompilations=true'), [
    'Budi Narottama',
    'Satu',
    'Ana',
    'Citra',
    'Tiga',
    'Dewi',
  ]);
});

const names = (list: any[]) => list.map((x) => x.name ?? x.title);

test('the whole map has one entry per album, merges aliases and leaves out hidden releases', async () => {
  const { albums, artists, links, members } = await readMap(db);
  assert.deepEqual(members, [{ bandId: 1, memberId: 3 }]); // once, though Citra has two profiles there
  assert.deepEqual(
    albums.map((a: any) => [a.id, a.versions]),
    [
      [1, [1, 6]],
      [2, [2]],
      [3, [3]],
      [4, [4]],
    ],
  );
  assert.deepEqual(
    artists.map((a: any) => [a.id, a.type, a.links]),
    [
      [1, 'band', 2],
      [2, 'act', 2],
      [3, 'person', 3],
      [4, 'act', 1],
      [5, 'person', 1],
    ],
  );
  assert.deepEqual(
    links.map((l: any) => `${l.artistId}-${l.albumId}`),
    ['1-1', '2-1', '2-2', '3-2', '3-3', '4-3', '5-4'],
  );
  assert.deepEqual(links[1], {
    artistId: 2,
    albumId: 1,
    main: false,
    track: false,
    roles: ['Drums'],
    verified: true,
    edition: null,
    creditedAs: null,
  });
});

test('the site gets the whole map that the last load saved', async () => {
  assert.equal((await get('/whole')).status, 503); // nothing worked out yet
  await db.query('insert into whole_map (doc) values ($1)', [JSON.stringify(whole(await readMap(db)))]);
  const { acts, connected } = (await get('/whole')).body;
  assert.deepEqual([acts.map((a: any) => a[1]), connected], [['Ana', 'Dewi'], 2]); // main artists only, joined by Citra
});

test('opened dots bring their neighbours, with the links between them', async () => {
  const open = async (keys: string) => {
    const { body } = await get(`/map?open=${keys}`);
    return [
      body.artists.map((a: any) => a.id),
      body.albums.map((a: any) => a.id),
      body.links.length,
      body.members.length,
    ];
  };
  assert.deepEqual(await open('a1'), [[1, 3], [1], 1, 1]); // Ana, her band member and her record
  assert.deepEqual(await open('a6'), await open('a3')); // a merged profile
  assert.deepEqual(await open('r6'), [[1, 2], [1], 2, 0]); // another version of 1
  const { body } = await get('/map?only=a1,r1'); // a story: only what it names
  assert.deepEqual(
    [body.artists.map((a: any) => a.id), body.albums.map((a: any) => a.id), body.links.length],
    [[1], [1], 1],
  );
  // A story also counts what somebody did under an alias, and says under which name: Dewi is Ana on record 1.
  const as = async (q: string) =>
    (await get(`/map?${q}`)).body.links.map((l: any) => [l.artistId, l.albumId, l.creditedAs]);
  assert.deepEqual(await as('only=a4,r1'), [[4, 1, 'Ana']]);
  assert.deepEqual(await as('only=a4,a1,r1'), [[1, 1, null]]); // not when the story names both
  assert.deepEqual(await as('open=a4'), [[4, 3, null]]);
  assert.equal((await get('/map?open=a1')).body.artists[1].links, 3); // counts links outside this part too
  assert.deepEqual(await open('r5'), [[], [], 0, 0]); // hidden
});

test('groups count each album once, with the genres, styles and labels of all its versions', async () => {
  const group = async (q: string) => {
    const { body } = await get(`/group?${q}`);
    return [body.name, body.records, names(body.acts), names(body.listed)];
  };
  assert.deepEqual(await group('kind=genre&name=Pop'), ['Pop', 1, ['Ana'], []]);
  assert.deepEqual((await get('/group?kind=genre&name=Rock')).body.styles, ['Punk']);
  assert.deepEqual(await group('kind=style&name=Punk'), ['Punk', 1, ['Ana'], []]);
  assert.deepEqual(await group('kind=label&id=3'), ['Rekaman', 1, ['Ana'], ['Satu']]);
  assert.deepEqual(await group('kind=era'), ['Year unknown', 4, ['Ana', 'Dewi'], ['Dua', 'Empat']]); // the last two have no main artist
  assert.deepEqual(
    (await get('/group?kind=label&id=1')).body.map.artists.map((a: any) => a.id),
    [1, 4],
  );
  // Its acts are joined as on the whole map, and only to each other.
  const {
      body: { acts, map },
    } = await get('/group?kind=era'),
    saved = (await get('/whole')).body;
  const lines = saved.lines
    .map((l: number[]) => l.map((i) => saved.acts[i][0]))
    .filter((l: number[]) => l.every((id) => acts.some((x: any) => x.id === id)));
  assert.deepEqual(map.near, lines);
  for (const q of ['kind=label&id=4', 'kind=label&id=99', 'kind=genre&name=Dangdut', 'kind=era&id=1970'])
    assert.equal((await get(`/group?${q}`)).status, 404, q);
});

test('the opening page: decades by earliest version, and acts with three dated records, in the decade most are from', async () => {
  await db.query(
    "update releases set year = 1990 where id = 1; update releases set year = 1989 where id = 6; update releases set year = 1995 where id in (2, 3); insert into credits (release_id, artist_id, credited_as, kind) values (2, 1, 'Ana', 'main'), (3, 1, 'Ana', 'main')",
  );
  try {
    const { body } = await get('/start');
    assert.deepEqual(
      [body.month, body.decades, body.genres],
      [
        '2026-12',
        [
          { decade: 1980, records: 1 },
          { decade: 1990, records: 2 },
          { decade: null, records: 1 },
        ],
        ['Pop', 'Rock'],
      ],
    );
    assert.deepEqual(body.starts, [{ id: 1, name: 'Ana', decade: 1990 }]);
    assert.equal((await get('/group?kind=era&id=1980')).body.name, '1980s');
  } finally {
    await db.query('update releases set year = null; delete from credits where artist_id = 1 and release_id in (2, 3)');
  }
});

test('search puts the exact name first, then the ones with most records, and tells equal names apart', async () => {
  await db.query(`insert into artists (id, name) values (201,'Nada'),(202,'Nada (2)'),(203,'Nada Baru'),(204,'Somebody');
    insert into releases (id, title, year, formats) values (301,'Lagu Satu',1970,'{}'),(302,'Lagu Dua',1985,'{}'),(303,'Lagu Tiga',1990,'{}');
    insert into credits (release_id, artist_id, credited_as, kind) values (301,202,'Nada','main'),(302,202,'Nada','main'),(303,201,'Nada','main'),(301,203,'Nada Baru','credit'),(302,203,'Nada Baru','credit'),(303,203,'Nada Baru','credit'),(303,204,'Nada','credit');
    insert into links select artist_id, release_id, true from credits where release_id > 300; insert into albums select id, id, false from releases where id > 300;
    insert into names select distinct c.artist_id, n.name from credits c join artists a on a.id = c.artist_id, lateral (values (a.display_name), (c.credited_as)) n(name) where c.release_id > 300`);
  try {
    const { results } = (await get('/search?q=nada')).body;
    assert.deepEqual(
      results.filter((r: any) => r.id > 200).map((r: any) => [r.id, r.records, r.year, r.lastYear, r.spelling]),
      [
        [202, 2, 1970, 1985, null],
        [201, 1, 1990, 1990, null],
        [203, 3, 1970, 1990, null],
        [204, 1, 1990, 1990, 'Nada'],
      ],
    );
    const [record] = (await get('/search?q=lagu%20satu')).body.results;
    assert.deepEqual([record.id, record.records, record.year, record.by], [301, null, 1970, ['Nada']]);
    assert.deepEqual((await get('/search?q=na')).body.results.map((r: any) => r.id).sort(), [201, 202, 203, 204]); // two letters: only the start of a name
    await db.query(`insert into releases (id, title, formats) select 400 + n, 'Lain ' || n, '{}' from generate_series(1, 20) n;
      insert into links select 204, id, true from releases where id > 400; insert into albums select id, id, false from releases where id > 400`);
    assert.equal((await get('/search?q=nada')).body.results[0].id, 204); // far better known by this spelling than the acts with this name
  } finally {
    await db.query(
      'delete from names where id > 200; delete from links where release_id > 300; delete from albums where release_id > 300; delete from credits where release_id > 300; delete from releases where id > 300; delete from artists where id > 200',
    );
  }
});

test('search says what each result is, and can leave out everything but artists', async () => {
  const kinds = async (q: string) => (await get(`/search?${q}`)).body.results.map((r: any) => `${r.kind} ${r.name}`);
  assert.deepEqual(await kinds('q=rekaman'), ['label Rekaman']);
  assert.deepEqual(await kinds('q=punk'), ['style Punk']);
  const [studio] = (await get('/search?q=studio%20satu')).body.results;
  assert.deepEqual(
    [studio.type, studio.id, studio.name, studio.kind, studio.records],
    ['studio', 5, 'Studio Satu', 'studio', 2],
  );
  assert.deepEqual(await kinds('q=studio&artistsOnly=true'), []);
  assert.deepEqual([await kinds('q=self-released'), await kinds('q=punk&artistsOnly=true')], [[], []]);
  assert.deepEqual(
    [(await kinds('q=ana'))[0], (await kinds('q=citra'))[0], (await kinds('q=dewi'))[0]],
    ['band Ana', 'person Citra', 'act Dewi'],
  );
});

test('a studio has the records made there, and a record the studios of all its versions', async () => {
  const studios = async (id: number) => (await get(`/releases/${id}`)).body.studios;
  assert.deepEqual(await studios(1), [{ id: 5, name: 'Studio Satu', records: 2 }]); // only its other version, 6, says so
  assert.deepEqual(
    (await studios(3)).map((s: any) => [s.name, s.records]),
    [
      ['Studio Dua', 1],
      ['Studio Satu', 2],
    ],
  );
  assert.deepEqual(await studios(4), []);
  const { body } = await get('/group?kind=studio&id=5');
  assert.deepEqual(
    [body.name, body.records, names(body.acts), names(body.listed)],
    ['Studio Satu', 2, ['Ana', 'Dewi'], ['Satu', 'Tiga']],
  );
  for (const q of ['kind=studio&id=1', 'kind=studio&id=99', 'kind=label&id=5'])
    assert.equal((await get(`/group?${q}`)).status, 404, q);
});

test('before the first load with studios, only their pages are missing', async () => {
  await db.query('alter table release_studios rename to later');
  try {
    assert.deepEqual((await get('/releases/1')).body.studios, []);
    assert.equal((await get('/group?kind=label&id=3')).status, 200);
    assert.equal((await get('/group?kind=studio&id=5')).status, 404);
  } finally {
    await db.query('alter table later rename to release_studios');
  }
});

test('a release has the tags of all its versions, and only real labels can be opened', async () => {
  const { body } = await get('/releases/1');
  assert.deepEqual(
    [body.genres, body.styles, body.labels.map((l: any) => [l.id, l.name])],
    [
      ['Pop', 'Rock'],
      ['Punk'],
      [
        [1, 'Label'],
        [3, 'Rekaman'],
        [null, 'Not On Label (Ana Self-released)'],
      ],
    ],
  );
});

test('unknown parameters, zero characters and mismatched groups never reach the database', async () => {
  const { query } = db;
  let asked = 0;
  db.query = ((...args: any[]) => {
    asked++;
    return (query as any).apply(db, args);
  }) as any;
  try {
    for (const u of [
      '/start?x=1',
      '/whole?x=1',
      '/artists/1?x=1',
      '/search?q=ana&x=1',
      '/start?constructor=1',
      '/search?q=%00',
      '/duplicates?q=%00',
      '/group?kind=genre&name=%00',
    ])
      assert.equal((await get(u)).status, 400, u);
    for (const u of [
      '/group?kind=era&name=abc',
      '/group?kind=era&name=x&id=1970',
      '/group?kind=label&name=x&id=1',
      '/group?kind=genre&name=Rock&id=7',
    ])
      assert.equal((await get(u)).status, 404, u);
    assert.equal(asked, 0);
    assert.equal((await get('/group?kind=era&name=unknown&id=0')).status, 200); // what the site sends
    assert.equal((await get('/group?kind=label&name=1&id=1')).status, 200);
    asked = 0;
    await get('/whole');
    await get('/whole');
    assert.ok(asked <= 1);
  } finally {
    db.query = query;
  }
});

test('songs have a page, are on the records they are on, and are found by search', async () => {
  const save = `insert into songs values
    ('pagi-2', 'Pagi', '[{"id":2,"name":"Budi Narottama"}]', false, 6, 5, '[{"id":1,"name":"Ana"}]'),
    ('sore-2', 'Sore', '[{"id":2,"name":"Budi Narottama"}]', false, 4, 2, '[]'),
    ('ana-9', 'Ana', '[{"id":9,"name":"Orang"}]', false, 3, 3, '[]');
    insert into song_places values (1, 0, 'pagi-2')`;
  await db.query(save);
  try {
    const { body } = await get('/songs/pagi-2');
    assert.deepEqual(
      [body.title, body.named, names(body.acts), body.more.map((s: any) => s.id)],
      ['Pagi', 5, ['Ana'], ['sore-2']],
    );
    assert.deepEqual((await get('/releases/1')).body.songPages, [{ line: 0, id: 'pagi-2', acts: 6 }]);
    assert.deepEqual((await get('/releases/2')).body.songPages, []);
    assert.deepEqual(
      (await get('/start')).body.songs.map((s: any) => s.id),
      ['pagi-2'],
    ); // five acts name the writer
    const hits = async (q: string) => (await get(`/search?q=${q}`)).body.results.map((r: any) => `${r.type} ${r.name}`);
    assert.deepEqual(await hits('pagi'), ['song Pagi']);
    assert.deepEqual((await hits('ana')).slice(0, 2), ['artist Ana', 'song Ana']); // the act stays on top
    assert.deepEqual(await hits('pagi&artistsOnly=true'), []);
    for (const u of ['/songs/pagi', '/songs/Pagi-2', '/songs/pagi-02', '/songs/pagi%2D2', '/songs/pagi-2?x=1'])
      assert.equal((await get(u)).status, 400, u);
    assert.equal((await get('/songs/pagi-3')).status, 404);
    // Right after a merge, the site can be newer than the database.
    await db.query('alter table songs rename to later');
    assert.equal((await get('/songs/pagi-2')).status, 404);
    assert.deepEqual((await get('/releases/1')).body.songPages, []);
    assert.deepEqual((await get('/start')).body.songs, []);
    assert.equal((await get('/search?q=ana')).body.results[0].name, 'Ana');
    await db.query('alter table later rename to songs');
  } finally {
    await db.query('delete from songs; delete from song_places');
  }
});

test('what a month brought, and the latest month on the opening page', async () => {
  assert.equal((await get('/new')).status, 404); // nothing to compare with yet
  const doc = (month: string, title: string) =>
    JSON.stringify({
      month,
      records: [{ id: 1, title, year: 1980, by: 'Ana', kind: 'known' }],
      acts: [],
      pairs: [],
      pairCount: 0,
      editions: 2,
    });
  await db.query('insert into news values ($1, $2), ($3, $4)', [
    '2026-11',
    doc('2026-11', 'Dulu'),
    '2026-12',
    doc('2026-12', 'Kini'),
  ]);
  try {
    const latest = (await get('/new')).body;
    assert.deepEqual([latest.records[0].title, latest.months], ['Kini', ['2026-12', '2026-11']]);
    assert.equal((await get('/new?month=2026-11')).body.records[0].title, 'Dulu');
    assert.equal((await get('/new?month=2026-10')).status, 404);
    for (const u of [
      '/new?month=',
      '/new?month=2026-13',
      '/new?month=2026-1',
      '/new?month=2026-12&month=2026-11',
      '/new?x=1',
    ])
      assert.equal((await get(u)).status, 400, u);
    assert.deepEqual((await get('/start')).body.news, {
      month: '2026-12',
      records: 1,
      acts: 0,
      recent: 0,
      tapes: [{ id: 1, title: 'Kini', year: 1980 }],
    });
    await db.query("delete from news where month = '2026-12'");
    assert.equal((await get('/start')).body.news, null); // news of an earlier month isn't new
    // Right after a merge, the site can be newer than the database.
    await db.query('alter table news rename to later');
    assert.equal((await get('/new')).status, 404);
    assert.equal((await get('/start')).body.news, null);
    await db.query('alter table later rename to news');
  } finally {
    await db.query('delete from news');
  }
});

test('a day has the albums that first came out on it, from old to new, but not their reissues', async () => {
  await db.query(`
    insert into releases (id, master_id, title, year, released, formats, genres) values
      (20,20,'Kedua',1999,'1999-02-29','{CD}','{Pop}'),(21,20,'Kedua',1999,'1999','{Cassette}','{Pop}'),
      (22,22,'Pertama',1980,'1980-03-01','{LP}','{Pop}'),
      (23,23,'Lama',1970,'1970','{LP}','{Pop}'),(24,23,'Lama',2001,'2001-03-01','{CD}','{Pop}'),
      (25,null,'Ulang',2003,'2003-03-01','{"CD, Album, Reissue"}','{Pop}'),
      (26,26,'Lebih Awal',2004,'2004-02-01','{CD}','{Pop}'),(27,26,'Lebih Awal',2004,'2004-03-01','{LP}','{Pop}'),
      (28,null,'Campur',2010,'2010-03-01','{CD}','{Pop}'),(29,null,'Separuh',2011,'2011-03-00','{CD}','{Pop}');
    insert into albums values (20,20,false),(21,20,false),(22,22,false),(23,23,false),(24,23,false),(25,25,false),(26,26,false),(27,26,false),(28,28,true),(29,29,false);
    insert into credits (release_id, artist_id, credited_as, kind) values (22,6,'C. Lama','main'),(22,1,'Ana','main'),(28,8,'Various','main'),(28,6,'Citra Lama','track')`);
  try {
    const { records, picks } = (await get('/day?day=03-01')).body;
    assert.deepEqual(records, [
      { id: 22, title: 'Pertama', year: 1980, various: false, by: ['Citra', 'Ana'] },
      { id: 28, title: 'Campur', year: 2010, various: true, by: [] },
    ]);
    assert.deepEqual(picks, [22]);
    assert.deepEqual(
      (await get('/day?day=02-29')).body.records.map((r: any) => r.id),
      [20],
    );
    assert.deepEqual((await get('/day?day=12-31')).body.records, []);
    assert.equal((await get('/day?day=02-30')).status, 404);
    for (const u of ['/day', '/day?day=3-1', '/day?day=13-01', '/day?day=03-01&day=03-02', '/day?day=03-01&x=1'])
      assert.equal((await get(u)).status, 400, u);
  } finally {
    await db.query(
      'delete from credits where release_id >= 20; delete from albums where release_id >= 20; delete from releases where id >= 20',
    );
  }
});

test('"Surprise me" picks from lists without compilations or placeholders', async () => {
  await db.query(`
    insert into artists (id, name) select n, 'Act ' || n from generate_series(30, 37) n;
    insert into releases (id, title, formats) select n, 'Album ' || n, '{CD}' from generate_series(30, 34) n;
    insert into albums select n, n, n > 32 from generate_series(30, 34) n;
    insert into credits (release_id, artist_id, credited_as, kind) select r, 30, 'Act 30', 'main' from generate_series(30, 32) r;
    insert into credits (release_id, artist_id, credited_as, kind) select r, 30, 'Act 30', 'track' from generate_series(33, 34) r;
    insert into links select 30, r, true from generate_series(30, 34) r;
    insert into links select a, 31, true from generate_series(31, 37) a`);
  try {
    assert.deepEqual((await get('/surprises')).body, { artist: [30], release: [31], song: [] });
  } finally {
    await db.query(
      'delete from links where release_id >= 30; delete from credits where release_id >= 30; delete from albums where release_id >= 30; delete from releases where id >= 30; delete from artists where id >= 30',
    );
  }
});

test('an error inside the API is not shown to visitors', async () => {
  const broken = buildApi({
    query: async () => {
      throw new Error('password authentication failed for user "someone"');
    },
  } as any);
  const res = await broken.inject('/start');
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.json(), {
    statusCode: 500,
    error: 'Internal Server Error',
    message: 'The atlas is not responding',
  });
});

test('bad input is 400 and hidden or unknown IDs are 404', async () => {
  for (const u of [
    '/search',
    '/search?q=%20',
    '/artists/abc',
    '/artists/99999999999',
    '/route?from=1',
    '/map',
    '/map?open=x1',
    '/map?only=x1',
    '/map?open=a1&only=a1',
    '/map?open=a1,r2',
    '/group?kind=mood',
    // Another spelling of a good address
    '/artists/01',
    '/artists/1.0',
    '/artists/1e0',
    '/artists/%31',
    '/artists/1?&',
    '/start?=',
    '/start?&&',
    '/route?from=1&&to=2',
    '/route?from=1&to=+2',
    '/duplicates?skip=00',
  ])
    assert.equal((await get(u)).status, 400, u);
  for (const u of ['/artists/999', '/artists/7', '/artists/8', '/artists/9', '/releases/5', '/route?from=1&to=7'])
    assert.equal((await get(u)).status, 404, u);
});

test('the Vercel entry point answers under /api and only lets good answers be cached', async () => {
  process.env.DATABASE_URL = `postgres://localhost/${NAME}`;
  const { default: handler } = await import('../api/index.ts');
  const server = createServer(handler);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const call = (path: string) =>
    fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { headers: { connection: 'close' } });
  const [found, missing] = [await call('/api/search?q=bud'), await call('/api/releases/5')];
  assert.equal(((await found.json()) as any).results[0].name, 'Budi Narottama');
  assert.match(found.headers.get('cache-control')!, /s-maxage=2592000/);
  assert.deepEqual([missing.status, missing.headers.get('cache-control')], [404, null]);
  server.close();
});

// Last, because it changes the data.
test('a possible duplicate needs more than a shared name', async () => {
  await db.query(`
    insert into artists (id, name) values (20,'Rudi Hartono (2)'),(21,'Rudi Hartono (3)'),(22,'Rudi Hartono (4)');
    insert into releases (id, title, formats) values (20,'Bersama','{CD}'),(22,'Sendiri','{CD}');
    insert into links values (20,20,true),(21,20,true),(22,22,true);
    insert into albums values (20,20,false),(22,22,false)`);
  await db.query(
    `begin; create temp table not_duplicates (a int, b int) on commit drop; delete from possible_duplicates; ${await readFile(new URL('../db/duplicates.sql', import.meta.url), 'utf8')}; commit`,
  );
  assert.deepEqual(
    (await get('/duplicates')).body.pairs.map((p: any) => [p.a.id, p.b.id, p.reason]),
    [[20, 21, 'same name, on the same record']],
  );
});

test('the opening page prefers acts on compilations over acts with more records', async () => {
  // Three acts with 3, 4 and 5 records from the 1970s. The first two sing on a compilation, the first on two.
  await db.query(`
    insert into artists (id, name) values (41,'Dua Kompilasi'),(42,'Satu Kompilasi'),(43,'Tanpa Kompilasi');
    insert into releases (id, title, year, formats) select 2000 + n, 'Album ' || n, 1975, '{LP}' from generate_series(1, 14) n;
    insert into albums select id, id, id > 2012 from releases where id > 2000;
    insert into credits (release_id, artist_id, credited_as, kind) select 2000 + n, case when n <= 3 then 41 when n <= 7 then 42 else 43 end, '', 'main' from generate_series(1, 12) n;
    insert into credits (release_id, artist_id, credited_as, kind) values (2013, 41, '', 'track'), (2014, 41, '', 'track'), (2013, 42, '', 'track');
    insert into links select distinct artist_id, release_id, true from credits where release_id > 2000`);
  assert.deepEqual(
    (await get('/start')).body.starts.map((a: any) => a.name),
    ['Dua Kompilasi', 'Satu Kompilasi'],
  );
});

test('knows when two lists of songs share one', () => {
  for (const [a, b] of [
    ['A1', 'A1'],
    ['A1, B2 to B4', 'B3'],
    ['A3 to B2', 'B1'],
    ['B1-B5', 'B4'],
    ['1-3', '1-3'],
    ['1 to 12', '9'],
    ['5, 6 & 7', '7'],
  ])
    assert.ok(shareSong(a!, b!) && shareSong(b!, a!), `${a} and ${b}`);
  for (const [a, b] of [
    ['A1', 'B1'],
    ['A1', 'A10'],
    ['1 to 4', '10'],
    ['1-3', '2-3'],
    ['4-6', '4-1, 4-7'],
    ['Lagu Satu', 'Lagu Dua'],
  ])
    assert.ok(!shareSong(a!, b!), `${a} and ${b}`);
});

test('without compilations, people on different songs of a record only connect through its main artist, not its designer', async () => {
  // Side A by Koes and Bimbo, one song together. Side B by Chrisye, with a song by a writer. An orchestra backs them all, and somebody drew the cover.
  await db.query(`
    insert into artists (id, name) values (61,'Koes'),(62,'Bimbo'),(63,'Chrisye B'),(64,'Orkes'),(65,'Cover Artist'),(66,'Writer');
    insert into releases (id, title, formats) values (3101,'Musik Santai','{LP}'),(3102,'Another','{LP}');
    insert into albums select id, id, false from releases where id in (3101, 3102);
    insert into credits (release_id, artist_id, credited_as, kind, tracks) values (3101,61,'','track','A1'),(3101,61,'','track','A2'),(3101,62,'','track','A2'),(3101,63,'','track','B1'),(3101,64,'','main',null),(3101,65,'','credit',null),(3101,66,'','credit','B1 to B3');
    insert into links select distinct artist_id, release_id, true from credits where release_id = 3101`);
  const route = async (from: number, to: number, skip = true) =>
    (await get(`/route?from=${from}&to=${to}&skipCompilations=${skip}`)).body.steps.map((s: any) => s.id);
  assert.deepEqual(await route(61, 63), [61, 3101, 64, 3101, 63]); // both sang with the orchestra
  assert.deepEqual(await route(61, 66), [61, 3101, 64, 3101, 66]); // a writer is only on their songs too
  assert.deepEqual(await route(63, 66), [63, 3101, 66]); // B1 is one of them
  assert.deepEqual(await route(61, 63, false), [61, 3101, 63]);
  assert.deepEqual(await route(61, 62), [61, 3101, 62]); // the same song
  assert.deepEqual(
    [await route(61, 64), await route(65, 63)],
    [
      [61, 3101, 64],
      [65, 3101, 63],
    ],
  ); // the whole record
  // Without a main artist, nobody links them: not the designer, and not by going out to the designer's band and back.
  await db.query(
    "update credits set kind = 'credit' where release_id = 3101 and kind = 'main'; insert into memberships values (64, 65)",
  );
  assert.deepEqual(await route(61, 63), []);
  // Another record of the orchestra and the third singer makes it a real link.
  await db.query(
    `insert into credits (release_id, artist_id, credited_as, kind) values (3102,64,'','main'),(3102,63,'','credit'); insert into links values (64, 3102, true), (63, 3102, true)`,
  );
  assert.deepEqual(await route(61, 63), [61, 3101, 64, 3102, 63]);
  assert.deepEqual(await route(63, 61), [63, 3102, 64, 3101, 61]);
});

test('a credit that only a reissue has shows its year, and routes avoid it when they can', async () => {
  // Badai Pasti Berlalu came out in 1977. Only the 2024 vinyl credits Herry Sutresna, who also worked with Senyawa.
  await db.query(`
    insert into artists (id, name) values (51,'Chrisye'),(52,'Herry Sutresna'),(53,'Senyawa'),(54,'Indra Q'),(55,'Musisi');
    insert into releases (id, master_id, title, year, formats) values (3001,300,'Badai Pasti Berlalu',1977,'{Cassette}'),(3002,300,'Badai Pasti Berlalu',2024,'{LP}'),
      (3003,null,'Iqlab',2021,'{LP}'),(3004,null,'20 Best',1996,'{CD}'),(3005,null,'Circle',2014,'{CD}');
    insert into albums select id, case id when 3002 then 3001 else id end, false from releases where id between 3001 and 3005;
    insert into credits (release_id, artist_id, credited_as, kind, role) values (3001,51,'','main',null),(3002,51,'','main',null),(3002,52,'','credit','Graphic Design'),(3003,52,'','credit','Design'),(3003,53,'','main',null);
    insert into links select artist_id, release_id, true from credits where release_id between 3001 and 3005`);
  const route = async () => (await get('/route?from=51&to=53')).body;
  const editions = (map: any) => map.links.map((l: any) => [l.artistId, l.albumId, l.edition]);
  const only = await route(); // the reissue is the only way
  assert.deepEqual(
    only.steps.map((s: any) => s.id),
    [51, 3002, 52, 3003, 53],
  );
  assert.deepEqual(editions(only.map), [
    [51, 3001, null],
    [52, 3001, 2024],
    [52, 3003, null],
    [53, 3003, null],
  ]);
  await db.query(`
    insert into credits (release_id, artist_id, credited_as, kind) values (3004,51,'','main'),(3004,54,'','credit'),(3005,54,'','credit'),(3005,53,'','main');
    insert into links select artist_id, release_id, true from credits where release_id in (3004, 3005)`);
  assert.deepEqual(
    (await route()).steps.map((s: any) => s.id),
    [51, 3004, 54, 3005, 53],
  );
  await db.query('update releases set year = null where id = 3002'); // without a year, nobody knows if it is later
  assert.deepEqual(editions((await get('/map?only=a52,r3001')).body), [[52, 3001, null]]);
});

test('an act with many records comes with all of them', async () => {
  await db.query(`insert into artists (id, name) values (30,'Koes Plus');
    insert into releases (id, title, formats) select 1000 + n, 'Volume ' || n, '{LP}' from generate_series(1, 60) n;
    insert into credits (release_id, artist_id, credited_as, kind, verified) select 1000 + n, 30, 'Koes Plus', 'main', true from generate_series(1, 60) n;
    insert into credits (release_id, artist_id, credited_as, kind, verified) values (1060, 1, 'Ana', 'credit', true);
    insert into links select artist_id, release_id, true from credits where release_id between 1001 and 1060; insert into albums select id, id, false from releases where id between 1001 and 1060`);
  const { albums, artists } = (await get('/map?open=a30')).body;
  assert.equal(albums.length, 60);
  assert.equal(artists[0].links, 60);
  const { releases } = (await get('/artists/30')).body;
  assert.deepEqual([releases.length, releases[0].albumId], [60, releases[0].id]);
});
