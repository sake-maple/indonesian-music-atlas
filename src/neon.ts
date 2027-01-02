// The connection to the live database, for the two functions on Vercel in api/.
import pg from 'pg';
import { fail, measured, tally, tracer } from './spans.ts';

/** Shows a new connection in the trace, because the first one after a quiet time has to wait until Neon is awake. */
class Client extends pg.Client {
  override connect(done?: any): any {
    const span = tracer.startSpan('db: connect'),
      counts = tally();
    if (counts) counts.connections++;
    // The pool always gives a function.
    return super.connect((err: Error | null) => {
      if (err) fail(span, err);
      span.end();
      done(err);
    });
  }
}

// The time limit for queries is set on the database user, in db/reader.sql: Neon's pooler may refuse it here.
export const db = new pg.Pool({
  Client,
  // Neon's address says require. pg checks the server's certificate either way, but warns that a later version won't for require.
  connectionString: process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full'),
  max: 3,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
db.on('error', (err) => console.error('Idle database connection closed:', err.message)); // Neon does this when it sleeps

const query = db.query.bind(db) as (sql: string, values?: unknown[]) => Promise<pg.QueryResult>;
db.query = ((sql: string, values?: unknown[]) => measured(sql, () => query(sql, values))) as typeof db.query;
