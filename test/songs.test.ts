// Which acts recorded the same song.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findSongs, titleKey, type Release } from '../src/songs.ts';
import { byDecade } from '../web/src/map/decades.ts';

let last = 0;
/** A record with one song, by one act, and the writers it names. */
function record(artistId: number, title: string, writers: [number, string][] = [], more: Partial<Release> = {}) {
  const id = ++last;
  const credit = { creditedAs: '', roleDetail: null, verified: true };
  return {
    id,
    albumId: id,
    title: `Album ${id}`,
    year: 1970 + id,
    songs: [['A1', title]],
    credits: [
      { ...credit, artistId, name: `Act ${artistId}`, kind: 'main', role: null, tracks: null },
      ...writers.map(([w, name]) => ({
        ...credit,
        artistId: w || null,
        name,
        creditedAs: name,
        kind: 'credit' as const,
        role: 'Written-By',
        tracks: 'A1',
      })),
    ],
    ...more,
  } as Release;
}
const GESANG: [number, string][] = [[90, 'Gesang Martohartono']],
  OTHER: [number, string][] = [[91, 'Rinto Harahap']];
const found = (releases: Release[], same?: [number, number][]) =>
  findSongs(releases, same).songs.map((s) => [s.id, s.acts.map((a) => a.id).sort(), s.named]);

test('a title is the same in the old spelling, with the kind of song in front, and as another version', () => {
  const same = (...titles: string[]) => assert.equal(new Set(titles.map((t) => titleKey(t)?.key)).size, 1, titles[0]);
  same(
    'Bengawan Solo',
    'Lgm. Bengawan Solo',
    'BENGAWAN SOLO (Live)',
    'Bengawan-Solo = River Solo',
    'Bengawan Solo [Remix]',
  );
  same('Sepanjang Jalan Kenangan', 'Sepandjang Djalan Kenangan');
  same('Juwita Malam', 'Djuwita Malam');
  same('Nyanyian Rindu', 'Njanjian Rindu');
  assert.notEqual(titleKey('Cinta (Untuk Mama)')?.key, titleKey('Cinta')?.key); // these brackets are part of the title
  for (const nothing of ['Intro', 'Untitled', '12', '???', 'さくら'])
    assert.equal(titleKey(nothing), undefined, nothing);
});

test('a song is a title and a writer, not a title alone', () => {
  const list = [1, 2, 3].map((a) => record(a, 'Rindu', GESANG));
  assert.deepEqual(found([...list, ...[4, 5, 6].map((a) => record(a, 'Rindu', OTHER))]), [
    ['rindu-90', [1, 2, 3], 3],
    ['rindu-91', [4, 5, 6], 3],
  ]);
  assert.deepEqual(found([1, 2, 3].map((a) => record(a, 'Rindu'))), []); // nobody named
  assert.deepEqual(found(list.slice(1)), []); // two acts are too few
});

test('a record without a writer counts only when the title clearly is one song', () => {
  const list = [1, 2, 3].map((a) => record(a, 'Rindu', GESANG));
  assert.deepEqual(found([...list, record(7, 'Rindu')]), [['rindu-90', [1, 2, 3, 7], 3]]);
  // Two songs with this title: act 7 can have either.
  const two = [...list, ...[4, 5, 6].map((a) => record(a, 'Rindu', OTHER))];
  assert.deepEqual(
    found([...two, record(7, 'Rindu')]).map((s) => s[1]),
    [
      [1, 2, 3],
      [4, 5, 6],
    ],
  );
  // But act 4's other record has the song act 4 is known for.
  const { songs, places } = findSongs([...two, record(4, 'Rindu')]);
  assert.equal(songs[1]!.acts.find((a) => a.id === 4)!.records.length, 2);
  assert.equal(places.length, 7);
  // An act that names somebody else sings another song, also on its records that name nobody.
  assert.deepEqual(found([...list, record(8, 'Rindu', OTHER), record(8, 'Rindu')])[0]![1], [1, 2, 3]);
  // Two acts are enough for a long title, because few are the same by chance.
  const long = 'Di Bawah Sinar Bulan';
  assert.equal(found([record(1, long, GESANG), record(2, long, GESANG), record(3, long)]).length, 1);
  assert.equal(found([record(1, 'Rindu', GESANG), record(2, 'Rindu', GESANG), record(3, 'Rindu')]).length, 0);
});

test('a writer counts as the same with another spelling or profile, and nobody in particular is no writer', () => {
  assert.deepEqual(
    found([
      record(1, 'Rindu', GESANG),
      record(2, 'Rindu', [[92, 'Gesang']]),
      record(3, 'Rindu', [[0, 'Gesang M.']]),
    ])[0]![1],
    [1, 2, 3],
  );
  const alias = [record(1, 'Rindu', GESANG), record(2, 'Rindu', GESANG), record(3, 'Rindu', [[93, 'Si Penulis']])];
  assert.equal(found(alias).length, 0);
  assert.deepEqual(found(alias, [[90, 93]])[0]![1], [1, 2, 3]);
  assert.deepEqual(found([1, 2, 3].map((a) => record(a, 'Rindu', [[94, 'N.N.']]))), []);
});

test('says whether writers worked together or records disagree', () => {
  const [together] = findSongs([1, 2, 3].map((a) => record(a, 'Rindu', [...GESANG, ...OTHER]))).songs;
  assert.deepEqual([together!.writers.length, together!.either], [2, false]);
  const mixed = [GESANG, GESANG, OTHER, OTHER, [...GESANG, ...OTHER]].map((w, i) => record(i + 1, 'Rindu', w));
  const [disagree] = findSongs(mixed).songs;
  assert.deepEqual([disagree!.writers.length, disagree!.either], [2, true]);
});

test('versions of an album are one record, with the year of the oldest that has the song', () => {
  const song = [1, 2].map((a) => record(a, 'Rindu', GESANG));
  const first = record(3, 'Lain', [], { albumId: 500, year: 1960 }),
    second = record(3, 'Rindu', [], { albumId: 500, year: 1975 }),
    third = record(3, 'Rindu', GESANG, { albumId: 500, year: 1990 });
  const act = findSongs([...song, third, second, first]).songs[0]!.acts.find((a) => a.id === 3)!;
  assert.deepEqual(act.records, [{ id: second.id, title: second.title, year: 1975, named: true, others: [] }]);
});

test('decades without anybody are kept, and acts without a year come last', () => {
  const act = (year: number | null) => ({ records: [{ year }] });
  assert.deepEqual(
    byDecade([act(1958), act(1975), act(null)]).map((d) => [d.decade, d.acts.length]),
    [
      [1950, 1],
      [1960, 0],
      [1970, 1],
      [null, 1],
    ],
  );
  assert.deepEqual(byDecade([]), []);
});
