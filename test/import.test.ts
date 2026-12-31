import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { compare } from '../src/compare.ts';
import { extract, save } from '../src/extract.ts';
import { parseRelease, splitRoles } from '../src/parse.ts';
import { RecordSplitter } from '../src/split.ts';
import { artist, dump, release } from './fixture.ts';

const run = (xml: string, checksum?: string, bytes = gzipSync(xml)) =>
  extract({ source: Readable.from([bytes]), labelIds: [180441], checksum });

test('splits records at every possible chunk size', () => {
  const data = Buffer.from(dump(release(1, 5, { notes: 'café 音楽' }), release(2, 5)));
  for (let size = 1; size <= data.length; size += size < 40 ? 1 : 97) {
    const ids: number[] = [],
      notes: string[] = [];
    const s = new RecordSplitter('release');
    for (let i = 0; i < data.length; i += size)
      s.push(data.subarray(i, i + size), (x) => {
        ids.push(parseRelease(x).id);
        notes.push(x.toString());
      });
    s.finish();
    assert.deepEqual(ids, [1, 2]);
    assert.ok(notes[0]!.includes('café 音楽'));
  }
});

test('keeps only the wanted label', async () => {
  // Release 180441 is on another label: the byte search hits it, the real check rejects it.
  const { releases, summary } = await run(
    dump(release(20, 180441), release(180441, 7), release(3, 180441), release(4, 1804412)),
  );
  assert.deepEqual(
    releases.map((r) => r.id),
    [3, 20],
  );
  assert.equal(summary.scanned, 4);
  assert.equal(summary.parsed, 3);
});

test('reads fields, credits, track credits and sub-tracks', () => {
  const r = parseRelease(
    Buffer.from(
      release(1, 180441, {
        master: 77,
        credits: artist(1, 'Fay Ismail', 'Engineer [Studio A, B], Mixed By', '', '3, 7'),
        tracks: `<track><position></position><title>Suite</title><duration/><sub_tracks><track><position>2a</position><title>Part</title><duration/><extraartists>${artist(2, 'Mondo Gascaro', 'Piano', 'Ramondo Gascaro')}</extraartists></track></sub_tracks></track>`,
      }),
    ),
  );
  assert.equal(r.title, 'Title & more');
  assert.equal(r.year, 2005);
  assert.equal(r.masterId, 77);
  assert.deepEqual(r.formats, ['CD, Album']);
  assert.deepEqual(r.credits, [
    { artistId: 1, name: 'Fay Ismail', creditedAs: null, role: 'Engineer', roleDetail: 'Studio A, B', tracks: '3, 7' },
    { artistId: 1, name: 'Fay Ismail', creditedAs: null, role: 'Mixed By', roleDetail: null, tracks: '3, 7' },
    {
      artistId: 2,
      name: 'Mondo Gascaro',
      creditedAs: 'Ramondo Gascaro',
      role: 'Piano',
      roleDetail: null,
      tracks: '2a',
    },
  ]);
  assert.deepEqual(
    r.tracks.map((t) => t.title),
    ['Suite', 'Part'],
  );
});

test('splits plain role lists', () => {
  assert.deepEqual(
    splitRoles('Drums, Handclaps').map((r) => r.role),
    ['Drums', 'Handclaps'],
  );
  assert.deepEqual(splitRoles(''), []);
});

test('survives control characters, and reports a broken record without stopping', async () => {
  const { releases, summary } = await run(
    dump(release(1, 180441, { notes: 'a\u0003b' }), release(2, 180441, { notes: '<oops>' }), release(3, 180441)),
  );
  assert.deepEqual(
    releases.map((r) => r.id),
    [1, 3],
  );
  assert.equal(summary.failed.length, 1);
});

test('rejects cut-off files, wrong files and bad checksums', async () => {
  const xml = dump(release(1, 180441), release(2, 180441));
  const gz = gzipSync(xml);
  await assert.rejects(run(xml, undefined, gz.subarray(0, gz.length - 40)));
  await assert.rejects(run(xml.slice(0, -60)), /middle of a release/);
  await assert.rejects(run('<artists></artists>'), /No releases found/);
  await assert.rejects(run(xml, 'abc'), /Checksum mismatch/);
});

test('running twice writes identical data and leaves no temporary files', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'aksara-'));
  const once = async (order: number[]) => {
    const { releases, summary } = await run(dump(...order.map((id) => release(id, 180441))));
    await save(dir, releases, summary);
    return readFile(join(dir, 'releases.jsonl'), 'utf8');
  };
  assert.equal(await once([1, 2, 3]), await once([3, 1, 2]));
  assert.deepEqual((await readdir(dir)).sort(), ['releases.jsonl', 'summary.json']);
});

test('comparison follows aliases and pools versions of one album', () => {
  const cd = parseRelease(
    Buffer.from(release(1, 180441, { master: 5, credits: artist(1, 'Gusti Pramudya', 'Drums') })),
  );
  const tape = parseRelease(
    Buffer.from(
      release(2, 180441, {
        master: 5,
        credits: artist(2, 'Fay Ismail (2)', 'Mixed By') + artist(3, 'New Person', 'Flute'),
      }),
    ),
  );
  const [r] = compare(
    {
      aliases: { 'Gusti Pramudya': 'Bemby Gusti' },
      records: [{ title: 'X', releaseId: 1, people: ['Bemby Gusti', 'fay ismail', 'Nobody'] }],
    },
    [cd, tape],
  );
  assert.deepEqual(r, {
    title: 'X',
    versions: [1, 2],
    confirmed: ['Bemby Gusti', 'fay ismail'],
    notFound: ['Nobody'],
    extra: ['New Person'],
  });
});
