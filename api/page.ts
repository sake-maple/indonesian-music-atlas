// Every page of the site on Vercel, with its own title and picture for shared links. The opening page is a file, web/index.html.
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { db } from '../src/neon.ts';
import { observed, routeIs } from '../src/observe.ts';
import { buildPages } from '../src/pages.ts';
import { kindOf } from '../web/src/lib/pages.ts';

// The build makes this file first, and includeFiles in vercel.json brings it along.
const answer = buildPages(db, readFileSync(join(process.cwd(), 'web/dist/index.html'), 'utf8'));

/** The picture of a page is /picture and the address of that page. */
const route = (path: string) => {
  const drawn = path.match(/^\/picture(\/.+)\.png$/)?.[1];
  return drawn ? `/picture${kindOf(drawn)}` : path === '/sitemap.xml' ? path : kindOf(path);
};

export default observed(async (req: IncomingMessage, res: ServerResponse) => {
  routeIs(route(req.url!.split('?', 1)[0]!));
  const { status, type, body, keep } = await answer(req.url!);
  res.writeHead(status, {
    'content-type': type,
    'cache-control': keep ? `public, max-age=0, s-maxage=${keep}` : 'no-store',
  });
  res.end(body);
});
