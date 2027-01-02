// The monthly import: resuming downloads, reading artists, and reporting what changed.
// The report test needs PostgreSQL's psql, and uses an altered copy of test/data, a small part of the real data, in its own database.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { promisify } from 'node:util';
import pg from 'pg';
import { download } from '../src/download.ts';
import { checkDrop, extract, extractArtists } from '../src/extract.ts';
import { dump, release } from './fixture.ts';

test('a download that breaks or stalls resumes where it stopped', async () => {
  const file = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  const ranges: (string | undefined)[] = [];
  const server = createServer((req, res) => {
    ranges.push(req.headers.range);
    const from = Number(/bytes=(\d+)-/.exec(req.headers.range ?? '')?.[1] ?? 0);
    res.writeHead(from ? 206 : 200, { 'content-length': file.length - from });
    if (ranges.length === 1)
      res.write(file.subarray(0, 2000), () => setTimeout(() => res.destroy(), 20)); // breaks
    else if (ranges.length === 2)
      res.write(file.subarray(from, from + 1000)); // stalls
    else res.end(file.subarray(from));
  }).listen(0);
  try {
    const parts: Buffer[] = [];
    for await (const part of download(`http://localhost:${(server.address() as AddressInfo).port}/`, {
      stallMs: 200,
      waitMs: 1,
    }))
      parts.push(part);
    assert.deepEqual(Buffer.concat(parts), file);
    assert.deepEqual(ranges, [undefined, 'bytes=2000-', 'bytes=3000-']);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

test('a release where the label only has another role is kept, with that role', async () => {
  const xml = dump(release(1, 5, { company: 180441 }), release(2, 5, { company: 99 }), release(3, 180441));
  const { releases } = await extract({ source: Readable.from([Buffer.from(xml)]), gzip: false, labelIds: [180441] });
  assert.deepEqual(
    releases.map((r) => [r.id, r.companies.map((c) => c.role)]),
    [
      [1, ['Distributed By']],
      [3, []],
    ],
  );
});

test('a chosen release keeps its studios, but no other companies', async () => {
  const xml = dump(release(1, 5, { company: 99 }), release(2, 5, { company: 99 }));
  const keep = (record: Buffer) => record.includes('<release id="1"');
  const { releases } = await extract({ source: Readable.from([Buffer.from(xml)]), gzip: false, labelIds: [], keep });
  assert.deepEqual(
    releases.map((r) => [r.id, r.companies]),
    [[1, [{ labelId: 77, name: 'Studio', role: 'Recorded At' }]]],
  );
});

test('reads members and groups of the wanted artists only', async () => {
  const xml =
    '<artists>\n<artist><id>1</id><name>Band (2)</name><members><name id="2">Ana &amp; Co</name><name id="3">Budi</name></members></artist>' +
    '<artist><id>12</id><name>Other</name></artist><artist><id>2</id><name>Ana &amp; Co</name><namevariations><name>A. Co</name></namevariations><aliases><name id="7">Ana Solo</name></aliases><groups><name id="1">Band (2)</name></groups></artist>\n</artists>';
  assert.deepEqual(
    await extractArtists({ source: Readable.from([Buffer.from(xml)]), gzip: false, ids: new Set([1, 2]) }),
    [
      {
        id: 1,
        name: 'Band (2)',
        members: [
          { id: 2, name: 'Ana & Co' },
          { id: 3, name: 'Budi' },
        ],
        groups: [],
        variations: [],
        aliases: [],
      },
      {
        id: 2,
        name: 'Ana & Co',
        members: [],
        groups: [{ id: 1, name: 'Band (2)' }],
        variations: ['A. Co'],
        aliases: [{ id: 7, name: 'Ana Solo' }],
      },
    ],
  );
});

test('a sudden drop in releases stops the import', () => {
  assert.doesNotThrow(() => checkDrop(400, 395));
  assert.throws(() => checkDrop(400, 300), /Only 300 releases, down from 400/);
});

test('the report lists what changed, manual fixes survive new data, and visitors can read during a load', async () => {
  const root = resolve(import.meta.dirname, '..'),
    dir = mkdtempSync(join(tmpdir(), 'atlas-')),
    name = 'indonesian_music_atlas_report_test';
  const env = { ...process.env, PGDATABASE: name, PGOPTIONS: '-c client_min_messages=warning' };
  const run = (cmd: string, ...args: string[]) =>
    execFileSync(cmd, args, { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const admin = (sql: string) => run('psql', '-X', '-q', '-d', 'postgres', '-c', sql);
  const load = () => {
    run('npm', 'run', '--silent', 'db:load');
    return run('npm', 'run', '--silent', 'db:report');
  };
  try {
    for (const path of ['db', 'src', 'web/src/lib', 'package.json'])
      cpSync(join(root, path), join(dir, path), { recursive: true });
    cpSync(join(root, 'test/data'), join(dir, 'data'), { recursive: true });
    cpSync(join(dir, 'data/releases.jsonl'), join(dir, 'data/previous.jsonl'));
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    admin(`drop database if exists ${name}`);
    admin(`create database ${name}`);
    assert.match(load(), /Nothing notable changed/);
    const onMap = () =>
      run(
        'psql',
        '-X',
        '-At',
        '-c',
        "select doc->>'connected', doc->>'acts' like '%Unknown Visitors%' from whole_map",
      ).trim();
    assert.match(onMap(), /^[1-9]\d+\|f$/);
    const news = () =>
      run(
        'psql',
        '-X',
        '-At',
        '-c',
        "select string_agg(concat_ws('|', month, doc->'records'->0->>'title', doc->'acts'->0->>'name', json_array_length(doc->'records')), ',') from news",
      ).trim();
    assert.equal(news(), ''); // the same data as before

    const file = join(dir, 'data/releases.jsonl');
    let rows = readFileSync(file, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    const find = (id: number) => rows.find((r) => r.id === id);
    const gone = find(37869606),
      kamar = find(16075847),
      jkt = find(5227378);
    rows = rows.filter((r) => r !== gone);
    const lost = kamar.credits.find(
      (c: any) => c.artistId > 0 && !kamar.artists.some((a: any) => a.artistId === c.artistId),
    );
    kamar.credits = kamar.credits.filter((c: any) => c.artistId !== lost.artistId);
    const credit = (artistId: number, by: string) => ({
      artistId,
      name: by,
      creditedAs: null,
      role: 'Lyrics By',
      roleDetail: null,
      tracks: null,
    });
    jkt.credits.push(credit(2099658, 'Fay Ismail'), credit(999999901, 'Aprilia Apsarri'));
    jkt.labels.push({ labelId: null, name: 'Only A Name', catalogNumber: '001' }); // Discogs has labels without an ID
    rows.push({
      ...gone,
      id: 999999902,
      masterId: null,
      title: 'Brand New',
      artists: [{ artistId: 999999903, name: 'Unknown Visitors', creditedAs: null }],
      credits: [],
      tracks: [],
    });
    writeFileSync(file, rows.map((r) => `${JSON.stringify(r)}\n`).join(''));

    // Somebody reads the site all through the load. Nobody may wait long, or find a table missing.
    const visitor = new pg.Client({ database: name, statement_timeout: 2000 });
    await visitor.connect();
    let loading = true,
      visits = 0;
    const loaded = promisify(execFile)('npm', ['run', '--silent', 'db:load'], { cwd: dir, env }).finally(() => {
      loading = false;
    });
    const visit = (async () => {
      // oxlint-disable-next-line no-unmodified-loop-condition -- the load ends it
      while (loading) {
        await visitor.query(
          'select count(*) from credits join links using (artist_id) join albums on albums.release_id = links.release_id join releases on releases.id = credits.release_id',
        );
        visits++;
      }
    })();
    try {
      await Promise.all([loaded, visit]);
    } finally {
      await loaded.catch(() => {});
      await visitor.end();
    }
    assert.ok(visits > 3);
    const review = run('npm', 'run', '--silent', 'db:report');
    assert.equal(news(), '2026-12|Brand New|Unknown Visitors|1');
    assert.match(onMap(), /\|t$/); // each load works the whole map out again
    assert.match(review, /New act: Unknown Visitors, on Brand New \(ID 999999903\)/);
    assert.ok(review.includes(`Release no longer in the data: ${gone.title}`));
    assert.ok(review.includes('is no longer credited on Kamar Gelap'));
    assert.match(
      review,
      /Possible duplicate: Aprilia Apsari \(2099670\) and Aprilia Apsarri \(999999901\), similar spelling/,
    );
    assert.match(review, /Discogs now credits Fay Ismail on JKT: SKRG/);
    assert.match(review, /New release: Brand New/);

    assert.match(
      run(
        'psql',
        '-X',
        '-At',
        '-c',
        `select l.id < 0 from labels l join release_labels rl on rl.label_id = l.id where l.name = 'Only A Name' and rl.release_id = ${jkt.id}`,
      ),
      /^t$/m,
    );
    const kept = run(
      'psql',
      '-X',
      '-At',
      '-c',
      `select (select count(*) from credits where source = 'manual'), (select count(*) from artist_aliases)`,
    ).trim();
    const expected = readFileSync(join(root, 'db/manual.sql'), 'utf8');
    assert.equal(kept, [/'manual', false\)/g, /^ {2}\(\d+, \d+\)/gm].map((p) => expected.match(p)?.length).join('|'));
  } finally {
    admin(`drop database if exists ${name}`);
    rmSync(dir, { recursive: true, force: true });
  }
});
