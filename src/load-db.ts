// The database that `npm run db:load` fills, for the parts of the load that run in Node.
import pg from 'pg';

const name = process.env.PGDATABASE || 'indonesian_music_atlas'; // a name, or a full address
// verify-full for the same reason as in api/index.ts. psql, which uses this address too, can't have it without a certificate file.
export const db = new pg.Pool(
  name.includes('://')
    ? { connectionString: name.replace('sslmode=require', 'sslmode=verify-full') }
    : { database: name },
);
