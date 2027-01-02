// The titles and pictures of shared links, without a database: only what the pages do with its answers.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Pool } from 'pg';
import { buildPages } from '../src/pages.ts';

const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
/** The pages, with this row as the answer to every query. */
function site(row?: object | Error) {
  const seen = { queries: 0 };
  const query = async () => {
    seen.queries++;
    if (row instanceof Error) throw row;
    return { rows: row ? [row] : [] };
  };
  return { answer: buildPages({ query } as unknown as Pool, html), seen };
}
const act = { id: 7, name: 'A "<b>$&</b>" & B', records: 30, first: 1970, last: 1980 };

test('a page has its own title and picture, and a name cannot add anything to it', async () => {
  const { status, body, keep } = await site(act).answer('/artist/7');
  assert.equal(status, 200);
  assert.ok(keep > 86_400);
  assert.match(
    String(body),
    /<title>A &quot;&lt;b&gt;\$&amp;&lt;\/b&gt;&quot; &amp; B · Indonesian Music Atlas<\/title>/,
  );
  assert.match(String(body), /og:image"\s+content="https:\/\/[^/"]+\/picture\/artist\/7\.png"/);
  assert.match(String(body), /og:description"\s+content="[^"]*30 records from 1970 to 1980/);
  assert.ok(!String(body).includes('<b>'));
});

test('search engines may keep acts with many records, under one address', async () => {
  const robots = async (row: object, path: string) =>
    String((await site(row).answer(path)).body).match(/"robots"\s+content="([^"]*)/)![1];
  assert.equal(await robots(act, '/artist/7'), 'nofollow');
  assert.equal(await robots(act, '/artist/8'), 'noindex, nofollow'); // a duplicate profile of 7
  assert.equal(await robots({ ...act, records: 3 }, '/artist/7'), 'noindex, nofollow');
});

test('a page in Indonesian has Indonesian words, and search engines only get the opening page', async () => {
  const { answer } = site(act);
  const page = async (path: string) => String((await answer(path)).body);
  const home = await page('/id');
  assert.match(home, /<html lang="id"/);
  assert.match(home, /<title>Indonesian Music Atlas</);
  assert.match(home, /"description"\s+content="Peta hubungan/);
  assert.match(home, /"robots"\s+content="nofollow"/);
  assert.match(home, /hreflang="en"/);
  const artist = await page('/id/artist/7');
  assert.match(artist, /og:description"\s+content="[^"]*30 rilisan dari tahun 1970 sampai 1980/);
  assert.match(artist, /og:image"\s+content="[^"]*\/picture\/id\/artist\/7\.png"/);
  assert.match(artist, /"robots"\s+content="noindex, nofollow"/);
  assert.ok(!artist.includes('hreflang'));
  assert.match(await page('/id/map/7'), /<title>[^<]* di peta · /);
  assert.match(await page('/id/stories'), /<title>Cerita · /);
  for (const path of ['/id/', '/id/nothing', '/id/id/artist/7', '/idx'])
    assert.equal((await answer(path)).status, 404, path);
});

test('an address that cannot exist, or with extra words, does not reach the database', async () => {
  const { answer, seen } = site(act);
  for (const path of [
    '/artist/07',
    '/artist/x',
    '/artist/7/8',
    '/artist/9999999999',
    '/nothing',
    '/wp-login.php',
    '/era/abc',
    '/new/2027-13',
    '/new/january',
    '/on-this-day/02-30',
    '/on-this-day/1-2',
    '/genre/%',
    '/genre/a%00',
    '/song/A-1',
    '/route/1/2/3',
    '/constructor',
    '//x',
  ])
    assert.equal((await answer(path)).status, 404, path);
  const extra = await answer('/artist/7?fbclid=x');
  assert.deepEqual([extra.status, extra.keep], [200, 0]);
  assert.equal((await answer('/picture/artist/7.png?x=1')).status, 404);
  assert.equal((await answer('/picture/genre/%50op.png')).status, 404);
  assert.equal(seen.queries, 0);
});

test('without the database the page still opens, and nobody keeps that answer', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { answer } = site(new Error('asleep'));
  const { status, body, keep } = await answer('/artist/7');
  assert.deepEqual([status, body, keep], [200, html, 0]);
  assert.equal((await answer('/picture/artist/7.png')).status, 503);
});

test('the picture is a PNG of the size that the page says, and a name in letters without a font has none', async () => {
  const { type, body } = await site(act).answer('/picture/artist/7.png');
  assert.equal(type, 'image/png');
  assert.deepEqual([(body as Buffer).readUInt32BE(16), (body as Buffer).readUInt32BE(20)], [1200, 630]);
  const chinese = site({ ...act, name: '鄧麗君' });
  assert.equal((await chinese.answer('/picture/artist/7.png')).status, 404);
  assert.match(String((await chinese.answer('/artist/7')).body), /og:image"\s+content="[^"]*preview\.jpg"/);
});
