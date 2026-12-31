// The last part of `npm run db:load`: works out the whole map from the new data and saves it for the site.
// It runs after the load, so until it finishes the site shows the previous map.
import pg from 'pg';
import { readMap } from './queries.ts';
import { whole } from './whole.ts';

const name = process.env.PGDATABASE || 'indonesian_music_atlas'; // a name, or a full address
// verify-full for the same reason as in api/index.ts. psql, which uses this address too, can't have it without a certificate file.
const db = new pg.Pool(
  name.includes('://')
    ? { connectionString: name.replace('sslmode=require', 'sslmode=verify-full') }
    : { database: name },
);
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
