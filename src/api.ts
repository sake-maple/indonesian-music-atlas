// The addresses of the API: what each one accepts, and which query answers it.
import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import type { Pool } from 'pg';
import {
  findNames,
  readMap,
  ARTIST,
  CANONICAL,
  DUPLICATES,
  GROUP,
  NEAR,
  RELEASE,
  START,
  TAGS,
  type Ids,
} from './queries.ts';
import { findRoute } from './route.ts';

const id = { type: 'integer', minimum: 1, maximum: 2147483647 } as const;
const idParams = { type: 'object', required: ['id'], properties: { id } } as const;

/**
 * Vercel keeps a copy per address, so an address has one spelling: 01, 1.0, %31 or a loose & would each reach the database again.
 * Vercel itself already writes the text of a query, such as a name, in one way.
 */
const NUMBERS = ['id', 'from', 'to', 'skip'];
function oneSpelling(url: string, values: Record<string, unknown>): boolean {
  const [path, query] = url.split('?', 2);
  if (path!.includes('%') || (query !== undefined && /(^|&)(&|=|$)/.test(query))) return false;
  return NUMBERS.every((name) => values[name] === undefined || /^(0|-?[1-9]\d*)$/.test(String(values[name])));
}

export function buildApi(db: Pool, opts: FastifyServerOptions = {}) {
  const app = Fastify(opts);

  // Only the parameters a route knows, in one spelling, and no zero characters, which PostgreSQL can't store. This runs before any query.
  app.addHook('onRequest', async (req, reply) => {
    const known = (req.routeOptions.schema?.querystring as { properties?: object } | undefined)?.properties ?? {};
    if (
      !req.is404 &&
      (/%00/.test(req.url) ||
        Object.keys(req.query as object).some((name) => !Object.hasOwn(known, name)) ||
        !oneSpelling(req.url, { ...(req.params as object), ...(req.query as object) }))
    ) {
      return reply.code(400).send({ statusCode: 400, error: 'Bad Request', message: 'Not an address the atlas uses' });
    }
  });
  // What went wrong inside is for the log, not for visitors.
  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (err.statusCode && err.statusCode < 500) return reply.send(err);
    req.log.error(err);
    return reply
      .code(500)
      .send({ statusCode: 500, error: 'Internal Server Error', message: 'The atlas is not responding' });
  });

  const map = (artists: Ids, releases: Ids) => readMap(db, artists, releases);

  app.get<{ Querystring: { q: string; artistsOnly: boolean } }>(
    '/search',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['q'],
          properties: {
            q: { type: 'string', maxLength: 60, pattern: '\\S' },
            artistsOnly: { type: 'boolean', default: false },
          },
        },
      },
    },
    async (req) => {
      const q = req.query.q.trim(),
        short = [...q].length < 3;
      const [tags, found] = await Promise.all([
        req.query.artistsOnly ? { rows: [] } : db.query(TAGS(short), [q]),
        findNames(db, short, [q, req.query.artistsOnly]),
      ]);
      return { results: [...tags.rows, ...found.rows] };
    },
  );

  for (const [path, sql] of [
    ['/artists/:id', ARTIST],
    ['/releases/:id', RELEASE],
  ] as const) {
    app.get<{ Params: { id: number } }>(path, { schema: { params: idParams } }, async (req, reply) => {
      const { rows } = await db.query(sql, [req.params.id]);
      return rows[0] ?? reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
    });
  }

  app.get<{ Querystring: { q: string; skip: number } }>(
    '/duplicates',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: {
            q: { type: 'string', maxLength: 100, default: '' },
            skip: { type: 'integer', minimum: 0, maximum: 1000000, default: 0 },
          },
        },
      },
    },
    async (req) => (await db.query(DUPLICATES, [req.query.q.trim(), req.query.skip])).rows[0],
  );

  // open: one act or record, such as a3675544 or r5224981, with everything next to it. More at once would have endless combinations.
  // only: up to 30 of them and the links between them, for a story.
  app.get<{ Querystring: { open?: string; only?: string } }>(
    '/map',
    {
      schema: {
        querystring: {
          type: 'object',
          oneOf: [{ required: ['open'] }, { required: ['only'] }],
          properties: {
            open: { type: 'string', pattern: '^[ar][1-9]\\d{0,8}$' },
            only: { type: 'string', pattern: '^[ar][1-9]\\d{0,8}(,[ar][1-9]\\d{0,8}){0,29}$' },
          },
        },
      },
    },
    async (req) => {
      const keys = (req.query.open ?? req.query.only)!.split(',');
      const ids = (type: string) => keys.filter((k) => k[0] === type).map((k) => Number(k.slice(1)));
      return readMap(db, ids('a'), ids('r'), !!req.query.open, !!req.query.only);
    },
  );

  // Kept for an hour: it is by far the biggest answer, and it changes once a month.
  let saved: { doc: string; until: number } | undefined;
  app.get('/whole', async (_req, reply) => {
    if (!saved || saved.until < Date.now()) {
      const row = (await db.query('select doc::text from whole_map')).rows[0];
      saved = row && { doc: row.doc, until: Date.now() + 3_600_000 };
    }
    const doc = saved?.doc;
    if (!doc)
      return reply
        .code(503)
        .send({ statusCode: 503, error: 'Service Unavailable', message: 'The whole map is still being worked out' });
    return reply.type('application/json').send(doc);
  });

  app.get('/start', async () => (await db.query(START)).rows[0]);

  app.get<{ Querystring: { kind: string; name: string; id: number } }>(
    '/group',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['kind'],
          properties: {
            kind: { enum: ['era', 'genre', 'style', 'label'] },
            name: { type: 'string', maxLength: 100, default: '' },
            id: { type: 'integer', minimum: -2147483648, maximum: 2147483647, default: 0 },
          },
        },
      },
    },
    async (req, reply) => {
      // A decade or label goes by its ID, a genre or style by its name. The site sends both, and they have to agree.
      const { kind, name, id: given } = req.query;
      const agree =
        kind === 'genre' || kind === 'style'
          ? given === 0
          : ['', String(given), given === 0 ? 'unknown' : ''].includes(name);
      if (!agree) return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
      const group = (await db.query(GROUP, [req.query.kind, req.query.name, req.query.id])).rows[0];
      if (!group.records)
        return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
      const ids = (list: { id: number }[]) => list.map((x) => x.id);
      if (!group.acts.length) return { ...group, map: await map([], ids(group.listed)) };
      const [drawn, near] = await Promise.all([map(ids(group.acts), []), db.query(NEAR, [ids(group.acts)])]);
      return { ...group, map: { ...drawn, near: near.rows[0].near } };
    },
  );

  // An empty list means the two are not connected.
  app.get<{ Querystring: { from: number; to: number; skipCompilations: boolean } }>(
    '/route',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['from', 'to'],
          properties: { from: id, to: id, skipCompilations: { type: 'boolean', default: false } },
        },
      },
    },
    async (req, reply) => {
      const ends = (await db.query(CANONICAL, [[req.query.from, req.query.to]])).rows;
      if (ends.length < 2)
        return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
      const steps = await findRoute(db, ends[0].id, ends[1].id, req.query.skipCompilations);
      const ids = (type: string) => steps.filter((s) => s.type === type).map((s) => s.id);
      return {
        from: ends[0],
        to: ends[1],
        steps,
        map: await map(steps.length ? ids('artist') : ends.map((e) => e.id), ids('release')),
      };
    },
  );

  return app;
}
