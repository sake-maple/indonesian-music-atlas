// The API on Vercel. Locally, use `npm start` instead.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApi } from '../src/api.ts';
import { db } from '../src/neon.ts';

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
