// Copies the records that the stories link to from data/ into test/data, which holds only a small part of the scene.
// Run it after adding a story: node test/browser/story-data.ts. Needs the full data in data/.
import { readFileSync, writeFileSync } from 'node:fs';
import { keys, stories } from '../../web/src/lib/stories.ts';

interface Release {
  id: number;
  masterId: number | null;
  artists: { artistId: number | null }[];
  credits: { artistId: number | null }[];
}
const read = <T>(path: string): T[] =>
  readFileSync(path, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
function add<T extends { id: number }>(name: string, wanted: T[]) {
  const path = `test/data/${name}.jsonl`,
    have = new Set(read<T>(path).map((x) => x.id)),
    extra = wanted.filter((x) => !have.has(x.id));
  writeFileSync(
    path,
    readFileSync(path, 'utf8').trimEnd() + '\n' + extra.map((x) => `${JSON.stringify(x)}\n`).join(''),
  );
  console.log(`${extra.length} ${name} added`);
}

const ids = new Set(
  stories
    .flatMap(keys)
    .filter((k) => k[0] === 'r')
    .map((k) => Number(k.slice(1))),
);
const all = read<Release>('data/releases.jsonl'),
  masters = new Set(all.filter((r) => ids.has(r.id) && r.masterId).map((r) => r.masterId));
const releases = all.filter((r) => ids.has(r.id) || masters.has(r.masterId)); // with every edition, for the years
const names = (list: Release[]) => new Set(list.flatMap((r) => [...r.artists, ...r.credits].map((c) => c.artistId)));
// A band that a story only mentions needs a record of its own to be in the atlas.
const known = names([...read<Release>('test/data/releases.jsonl'), ...releases]);
for (const id of stories
  .flatMap(keys)
  .filter((k) => k[0] === 'a')
  .map((k) => Number(k.slice(1)))) {
  const own = known.has(id) ? undefined : all.find((r) => r.artists.some((a) => a.artistId === id));
  if (own) releases.push(own);
}
const people = names(releases);
add('releases', releases);
add(
  'artists',
  read<{ id: number }>('data/artists.jsonl').filter((a) => people.has(a.id)),
);
