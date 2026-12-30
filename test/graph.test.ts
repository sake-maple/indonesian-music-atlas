// How the site turns one part of the atlas into dots and lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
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
