// How the site turns one part of the atlas into dots and lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGraph } from '../web/src/graph.ts';

test('dots and lines keep what the server knows about the whole atlas', () => {
  const g = buildGraph({
    albums: [{ id: 1, title: 'Satu', year: 1989, versions: [1, 6] }],
    artists: [{ id: 1, name: 'Ana', type: 'band', links: 2 }, { id: 3, name: 'Citra', type: 'person', links: 3 }, { id: 5, name: 'Eko', type: 'person', links: 1 }],
    links: [{ artistId: 1, albumId: 1, main: true, track: false, roles: [], verified: true }],
    members: [{ bandId: 1, memberId: 3 }],
  });
  assert.equal(g.albumOf.get(6), 1);
  assert.deepEqual([...g.edgeByKey.keys()], ['a1-r1', 'a3-a1']);
  assert.deepEqual(g.nodes.map((n) => [n.key, n.degree, n.minor]), [['r1', 1, false], ['a1', 2, false], ['a3', 3, false], ['a5', 1, true]]);
});
