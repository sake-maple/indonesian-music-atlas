// The connection to the live database, for the two functions on Vercel in api/.
import pg from 'pg';

// The time limit for queries is set on the database user, in db/reader.sql: Neon's pooler may refuse it here.
export const db = new pg.Pool({
  // Neon's address says require. pg checks the server's certificate either way, but warns that a later version won't for require.
  connectionString: process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full'),
  max: 3,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
db.on('error', (err) => console.error('Idle database connection closed:', err.message)); // Neon does this when it sleeps
