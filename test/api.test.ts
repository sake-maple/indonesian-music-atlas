// Needs PostgreSQL running locally. Uses its own throwaway database, never the real one.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import pg from 'pg';
import { buildApi } from '../src/api.ts';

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
  // Ana -1- Budi -2- Citra(+alias) -3- Dewi. Eko is alone on 4. 5 is foreign. 6 is another version of 1.
  await db.query(`
    insert into artists (id, name, flag) values (1,'Ana (8)',null),(2,'Budi Narottama',null),(3,'Citra',null),(4,'Dewi',null),(5,'Eko',null),
      (6,'Citra Lama',null),(7,'Foreign Act','foreign'),(8,'Various','placeholder'),(9,'Hidden Guest',null);
    insert into artist_aliases values (6,3);
    insert into labels values (1,'Label'),(2,'Aksara');
    insert into name_variations values (2,'Boedi N'),(6,'C. Lama');
    insert into discogs_aliases values (4,1,'Ana (8)'),(4,88,'Dewi Solo (3)'),(3,6,'Citra Lama');
    insert into possible_duplicates values (2,4,'similar spelling');
    insert into source values ('2026-12');
    update artists set is_band = true where id = 1;
    update artists set in_band = true where id = 3;
    insert into members values (1,6,'Citra Lama'),(1,3,'Citra'),(1,77,'Not Credited (2)');
    insert into releases (id, master_id, title, formats) values (1,10,'Satu','{CD}'),(2,null,'Dua','{CD}'),(3,null,'Tiga','{CD}'),(4,null,'Empat','{CD}'),(5,null,'Lima','{CD}'),(6,10,'Satu','{Cassette}');
    update releases set genres = '{Rock}', styles = '{Punk}' where id = 1;
    update releases set genres = '{Pop,Rock}' where id = 6;
    insert into labels values (3,'Rekaman (2)'),(4,'Not On Label (Ana Self-released)');
    insert into release_labels select id, 1, 'AK' from releases;
    insert into release_labels values (1,3,'R'),(1,4,'none');
    insert into release_companies values (3,2,'Distributed By');
    insert into credits (release_id, artist_id, credited_as, kind, role, verified) values
      (1,1,'Ana','main',null,true),(1,2,'Budi N.','credit','Drums',true),
      (2,8,'Various','main',null,true),(2,2,'Budi','track',null,true),(2,3,'Citra','credit',null,false),
      (3,6,'Citra Lama','credit','Vocals',true),(3,4,'Dewi','main',null,true),(3,null,'No Profile','credit','Photography',true),
      (4,8,'Various','main',null,true),(4,5,'Eko','credit','Bass',true),
      (5,7,'Foreign Act','main',null,true),(5,9,'Hidden Guest','credit','Bass',true),(5,1,'Ana','credit','Vocals',true)`);
});
after(async () => {
  await app.close();
  await db.end();
  // force: the Vercel entry point keeps its own connection open for a few seconds.
  await admin.query(`drop database if exists ${NAME} with (force)`);
  await admin.end();
});

const get = async (url: string) => { const r = await app.inject(url); return { status: r.statusCode, body: r.json() }; };

test('search finds partial, misspelled and alias names, and hides foreign releases', async () => {
  const names = async (q: string) => (await get(`/search?q=${encodeURIComponent(q)}`)).body.results.map((r: any) => `${r.type} ${r.id} ${r.name}`);
  assert.deepEqual(await names('bud'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Budi Narotama'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Citra Lama'), ['artist 3 Citra']);
  assert.deepEqual(await names('Boedi'), ['artist 2 Budi Narottama']);
  assert.deepEqual(await names('Satu'), ['release 1 Satu']);
  assert.equal((await names('a'))[0], 'artist 1 Ana');
  for (const q of ['Foreign Act', 'Hidden Guest', 'Lima', 'Various', '%', "'"]) assert.deepEqual(await names(q), [], q);
});

test('artist details merge duplicate profiles', async () => {
  const { body } = await get('/artists/6');
  assert.deepEqual([body.id, body.name, body.otherProfiles, body.releases.map((r: any) => r.id)], [3, 'Citra', ['Citra Lama'], [2, 3]]);
  assert.equal(body.releases[0].credits[0].verified, false);
  assert.deepEqual((await get('/artists/1')).body.releases.map((r: any) => r.id), [1]);
});

test('Discogs aliases and possible duplicates are shown, not merged', async () => {
  const dewi = (await get('/artists/4')).body;
  assert.deepEqual(dewi.alsoKnownAs, [{ id: 1, name: 'Ana' }, { id: null, name: 'Dewi Solo' }]);
  assert.deepEqual(dewi.possibleDuplicates, [{ id: 2, name: 'Budi Narottama', reason: 'similar spelling' }]);
  assert.deepEqual((await get('/artists/2')).body.possibleDuplicates.map((d: any) => d.id), [4]);
  assert.deepEqual((await get('/artists/3')).body.alsoKnownAs, []);
  assert.deepEqual((await get('/duplicates')).body.pairs, [{ a: { id: 2, name: 'Budi Narottama' }, b: { id: 4, name: 'Dewi' }, reason: 'similar spelling' }]);
});

test('band members link both ways, once per person', async () => {
  assert.deepEqual((await get('/artists/1')).body.members, [{ id: 3, name: 'Citra' }, { id: null, name: 'Not Credited' }]);
  assert.deepEqual((await get('/artists/3')).body.memberOf, [{ id: 1, name: 'Ana' }]);
  assert.deepEqual((await get('/graph')).body.bands, [{ id: 1, band: true, inBand: false }, { id: 3, band: false, inBand: true }]);
  assert.deepEqual((await get('/releases/3')).body.companies, [{ name: 'Aksara', role: 'Distributed By' }]);
});

test('release details list credits and other versions', async () => {
  const { body } = await get('/releases/1');
  assert.deepEqual(body.versions.map((v: any) => v.id), [6]);
  assert.deepEqual(body.credits.map((c: any) => [c.artistId, c.name, c.creditedAs]), [[1, 'Ana', 'Ana'], [2, 'Budi Narottama', 'Budi N.']]);
  assert.deepEqual((await get('/releases/3')).body.credits.map((c: any) => c.artistId), [3, 4, null]);
  assert.equal((await get('/releases/2')).body.credits[0].artistId, null);
});

test('route is the shortest path, through aliases, and marks unverified links', async () => {
  const { body } = await get('/route?from=2&to=4');
  assert.deepEqual(body.steps.map((s: any) => s.name), ['Budi Narottama', 'Dua', 'Citra', 'Tiga', 'Dewi']);
  assert.deepEqual(body.steps.map((s: any) => s.nextVerified), [true, false, true, true, null]);
  assert.deepEqual((await get('/route?from=6&to=3')).body.steps.map((s: any) => s.id), [3]);
  assert.deepEqual((await get('/route?from=1&to=5')).body.steps, []);
  assert.equal((await get('/route?from=1&to=2&skipCompilations=true')).body.steps.length, 3);
});

test('route goes through band members, also when compilations are skipped', async () => {
  const names = async (q: string) => (await get(`/route?${q}`)).body.steps.map((s: any) => s.name);
  assert.deepEqual(await names('from=1&to=4'), ['Ana', 'Citra', 'Tiga', 'Dewi']);
  assert.deepEqual(await names('from=6&to=1'), ['Citra', 'Ana']);
  assert.deepEqual(await names('from=2&to=4&skipCompilations=true'), ['Budi Narottama', 'Satu', 'Ana', 'Citra', 'Tiga', 'Dewi']);
});

test('graph has one entry per album, merges aliases and leaves out hidden releases', async () => {
  const { albums, links, members } = (await get('/graph')).body;
  assert.deepEqual(members, [{ bandId: 1, memberId: 3 }]); // once, though Citra has two profiles there
  assert.deepEqual(albums.map((a: any) => [a.id, a.versions, a.compilation]), [[1, [1, 6], false], [2, [2], true], [3, [3], false], [4, [4], true]]);
  assert.deepEqual(links.map((l: any) => `${l.artistId}-${l.albumId}`), ['1-1', '2-1', '2-2', '3-2', '3-3', '4-3', '5-4']);
  assert.deepEqual(links[1], { artistId: 2, name: 'Budi Narottama', albumId: 1, main: false, track: false, roles: ['Drums'], verified: true });
});

test('an album has the genres, styles and labels of all its versions, without the self-released label', async () => {
  const { albums, labels } = (await get('/graph')).body;
  assert.deepEqual([albums[0].genres, albums[0].styles, albums[0].labels], [['Pop', 'Rock'], ['Punk'], [1, 3]]);
  assert.deepEqual([albums[1].genres, albums[1].styles], [[], []]);
  assert.deepEqual(labels, [{ id: 1, name: 'Label' }, { id: 3, name: 'Rekaman' }]);
  assert.deepEqual((await get('/search?q=rekaman')).body.results.map((r: any) => [r.type, r.id, r.name]), [['label', 3, 'Rekaman']]);
  assert.deepEqual((await get('/search?q=self-released')).body.results, []);
});

test('the site keeps working on a database loaded before genres existed', async () => {
  await db.query('alter table releases rename column genres to genres_old');
  try { assert.deepEqual((await get('/graph')).body.albums[0].genres, []); } finally { await db.query('alter table releases rename column genres_old to genres'); }
});

test('bad input is 400 and hidden or unknown IDs are 404', async () => {
  for (const u of ['/search', '/search?q=%20', '/artists/abc', '/artists/99999999999', '/route?from=1']) assert.equal((await get(u)).status, 400, u);
  for (const u of ['/artists/999', '/artists/7', '/artists/8', '/artists/9', '/releases/5', '/route?from=1&to=7']) assert.equal((await get(u)).status, 404, u);
});

test('the Vercel entry point answers under /api and only lets good answers be cached', async () => {
  process.env.DATABASE_URL = `postgres://localhost/${NAME}`;
  const { default: handler } = await import('../api/index.ts');
  const server = createServer(handler);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const call = (path: string) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { headers: { connection: 'close' } });
  const [found, missing] = [await call('/api/search?q=bud'), await call('/api/releases/5')];
  assert.equal(((await found.json()) as any).results[0].name, 'Budi Narottama');
  assert.match(found.headers.get('cache-control')!, /s-maxage=3600/);
  assert.deepEqual([missing.status, missing.headers.get('cache-control')], [404, null]);
  server.close();
});
