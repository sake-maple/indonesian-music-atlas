// Part of `npm run db:load`: works out the whole map from the new data and saves it for the site.
// It runs after the load, so until it finishes the site shows the previous map.
import { db } from './load-db.ts';
import { readMap } from './queries.ts';
import { whole } from './whole.ts';

try {
  const map = whole(await readMap(db));
  if (!map.acts.length) throw new Error('No acts to put on the whole map.');
  await db.query('insert into whole_map (doc) values ($1) on conflict (one) do update set doc = excluded.doc', [
    JSON.stringify(map),
  ]);
  console.log(
    `Whole map: ${map.acts.length} acts, ${map.connected} connected, in ${Math.round(performance.now() / 1000)}s.`,
  );
} finally {
  await db.end();
}
