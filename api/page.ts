// Every page of the site on Vercel, with its own title and picture for shared links. The opening page is a file, web/index.html.
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { db } from '../src/neon.ts';
import { buildPages } from '../src/pages.ts';

// The build makes this file first, and includeFiles in vercel.json brings it along.
const answer = buildPages(db, readFileSync(join(process.cwd(), 'web/dist/index.html'), 'utf8'));

export default async (req: IncomingMessage, res: ServerResponse) => {
  const { status, type, body, keep } = await answer(req.url!);
  res.writeHead(status, {
    'content-type': type,
    'cache-control': keep ? `public, max-age=0, s-maxage=${keep}` : 'no-store',
  });
  res.end(body);
};
