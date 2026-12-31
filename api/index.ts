// The API on Vercel. Locally, use `npm start` instead.
import type { IncomingMessage, ServerResponse } from 'node:http';
import pg from 'pg';
import { buildApi } from '../src/api.ts';

// The time limit for queries is set on the database user, in db/reader.sql: Neon's pooler may refuse it here.
const db = new pg.Pool({
  // Neon's address says require. pg checks the server's certificate either way, but warns that a later version won't for require.
  connectionString: process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full'),
  max: 3,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
db.on('error', (err) => console.error('Idle database connection closed:', err.message)); // Neon does this when it sleeps
const app = buildApi(db, {
  logger: { level: 'warn' },
  rewriteUrl: (req) => req.url!.replace(/^\/api(?=\/|$)/, '') || '/',
});
// The data changes monthly, so Vercel may answer from its own copy and refresh it in the background.
app.addHook('onSend', async (_req, reply) => {
  if (reply.statusCode === 200)
    reply.header('cache-control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
});
await app.ready();

export default (req: IncomingMessage, res: ServerResponse) => app.routing(req, res);
