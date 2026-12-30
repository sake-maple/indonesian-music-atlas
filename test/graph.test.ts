// The site's own logic: grouping by decade and picking the opening acts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGraph, eras, group, recordsBy, starters, type GraphData } from '../web/src/graph.ts';

const album = (id: number, year: number | null) => ({ id, title: `Album ${id}`, year, compilation: false, versions: [id], genres: ['Rock'], styles: id < 3 ? ['Punk'] : [], labels: [] });
const link = (artistId: number, albumId: number, main = true) => ({ artistId, name: `Act ${artistId}`, albumId, main, track: !main, roles: [], verified: true });
const data: GraphData = {
  month: null, labels: [], bands: [], members: [{ bandId: 1, memberId: 2 }],
  albums: [album(1, 1989), album(2, 1990), album(3, 1999), album(4, null), album(5, 1995)],
  links: [link(1, 1), link(1, 2), link(1, 3), link(2, 3), link(2, 4), link(3, 5, false)],
};

test('eras count each album once, by decade, with undated ones last', () => {
  const found = eras(buildGraph(data)).map((e) => [e.name, e.records.length, e.acts.map((a) => `${a.node.name}: ${a.records}`), e.compilations.map((r) => r.name)]);
  assert.deepEqual(found, [
    ['1980s', 1, ['Act 1: 1'], []],
    ['1990s', 3, ['Act 1: 2', 'Act 2: 1'], ['Album 5']], // 5 has only track artists
    ['Year unknown', 1, ['Act 2: 1'], []],
  ]);
});

test('a style groups its own records and acts', () => {
  const styles = recordsBy(buildGraph(data).nodes, (a) => a.styles);
  assert.deepEqual([...styles.keys()], ['Punk']);
  assert.deepEqual(group('Punk', styles.get('Punk')!).acts.map((a) => [a.node.name, a.records]), [['Act 1', 2]]);
});

test('an opening act needs three dated records and belongs to the decade of its first', () => {
  assert.deepEqual(starters(buildGraph(data)).map((s) => [s.node.name, s.decade]), [['Act 1', 1980]]);
});
