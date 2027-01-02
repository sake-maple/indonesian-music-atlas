// The API on Vercel. Locally, use `npm start` instead.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { buildApi } from '../src/api.ts';
import { db } from '../src/neon.ts';
import { observed, routeIs } from '../src/observe.ts';

const app = buildApi(db, {
  logger: { level: 'warn', stream: process.stderr }, // stderr, or Vercel doesn't count them as errors
  rewriteUrl: (req) => req.url!.replace(/^\/api(?=\/|$)/, '') || '/',
});
// The data changes monthly, and publish.yml redeploys after each load, which starts without copies. So Vercel may keep an answer for 30 days:
// a search engine that comes back doesn't wake the database again.
app.addHook('onSend', async (req, reply) => {
  routeIs(req.routeOptions.url ?? 'unknown');
  if (reply.statusCode === 200) reply.header('cache-control', 'public, max-age=0, s-maxage=2592000');
});
await app.ready();

export default observed((req: IncomingMessage, res: ServerResponse) => app.routing(req, res));
