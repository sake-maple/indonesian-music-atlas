// The addresses of the API: what each one accepts, and which query answers it.
import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import type { Pool } from 'pg';
import {
  findNames,
  readMap,
  ARTIST,
  CANONICAL,
  DAY,
  DUPLICATES,
  FIND_SONGS,
  GROUP,
  MOST_RECORDED,
  NEAR,
  RELEASE,
  SONG,
  SONGS_ON,
  START,
  STUDIOS,
  SURPRISES,
  TAGS,
  type Ids,
} from './queries.ts';
import { isDay } from '../web/src/lib/day.ts';
import { mailer, type Message } from './contact.ts';
import { highlights, type Dated } from './day.ts';
import { tease, type News } from './news.ts';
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

export function buildApi(db: Pool, opts: FastifyServerOptions = {}, post = mailer()) {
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

  /** The answer, or nothing while the database has no songs, news or studios yet: a merge updates the site a few minutes before the first load that makes them. */
  const newerRows = async (sql: string, values: unknown[] = []) => {
    try {
      return (await db.query(sql, values)).rows;
    } catch (err) {
      if ((err as { code?: string }).code === '42P01') return []; // no such table
      throw err;
    }
  };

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
      const [tags, found, songs] = await Promise.all([
        req.query.artistsOnly ? { rows: [] } : db.query(TAGS(short), [q]),
        findNames(db, short, [q, req.query.artistsOnly]),
        req.query.artistsOnly ? [] : newerRows(FIND_SONGS(short), [q]),
      ]);
      // Songs come second, so that Enter still opens the best act. Only a song with exactly that title can be on top.
      const same = (hit?: { name: string }) => hit?.name.toLowerCase() === q.toLowerCase(),
        [best, ...rest] = found.rows;
      const songFirst = same(songs[0]) && !(best?.type === 'artist' && same(best));
      return {
        results: [
          ...tags.rows,
          ...(songFirst || !best ? songs : [best, ...songs]),
          ...(songFirst && best ? found.rows : rest),
        ],
      };
    },
  );

  const missing = { statusCode: 404, error: 'Not Found', message: 'Not in the atlas' };
  app.get<{ Params: { id: number } }>('/artists/:id', { schema: { params: idParams } }, async (req, reply) => {
    const { rows } = await db.query(ARTIST, [req.params.id]);
    return rows[0] ?? reply.code(404).send(missing);
  });

  app.get<{ Params: { id: number } }>('/releases/:id', { schema: { params: idParams } }, async (req, reply) => {
    const [{ rows }, [on], studios] = await Promise.all([
      db.query(RELEASE, [req.params.id]),
      newerRows(SONGS_ON, [req.params.id]),
      newerRows(STUDIOS, [req.params.id]),
    ]);
    return rows[0] ? { ...rows[0], songPages: on?.songs ?? [], studios } : reply.code(404).send(missing);
  });

  app.get<{ Params: { song: string } }>(
    '/songs/:song',
    {
      schema: {
        params: {
          type: 'object',
          required: ['song'],
          properties: { song: { type: 'string', pattern: '^[a-z0-9]{2,100}-[1-9]\\d{0,9}$' } },
        },
      },
    },
    async (req, reply) => (await newerRows(SONG, [req.params.song]))[0] ?? reply.code(404).send(missing),
  );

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
      const row = (await db.query('-- whole map\nselect doc::text from whole_map')).rows[0];
      saved = row && { doc: row.doc, until: Date.now() + 3_600_000 };
    }
    const doc = saved?.doc;
    if (!doc)
      return reply
        .code(503)
        .send({ statusCode: 503, error: 'Service Unavailable', message: 'The whole map is still being worked out' });
    return reply.type('application/json').send(doc);
  });

  app.get('/start', async () => {
    const [{ rows }, [most], [latest]] = await Promise.all([
      db.query(START),
      newerRows(MOST_RECORDED),
      newerRows('-- latest news\nselect doc from news order by month desc limit 1'),
    ]);
    const news = latest?.doc as News | undefined;
    // Old news isn't new this month.
    return { ...rows[0], songs: most?.songs ?? [], news: news?.month === rows[0].month ? tease(news!) : null };
  });

  // What a month brought. Without a month, the latest one. months: every month there is.
  app.get<{ Querystring: { month?: string } }>(
    '/new',
    {
      schema: {
        querystring: {
          type: 'object',
          properties: { month: { type: 'string', pattern: '^20\\d\\d-(0[1-9]|1[0-2])$' } },
        },
      },
    },
    async (req, reply) => {
      const [found] = await newerRows(
        `-- news of a month
         select (select json_agg(month order by month desc) from news) as months,
           (select doc from news where month = coalesce($1, (select max(month) from news))) as doc`,
        [req.query.month ?? null],
      );
      return found?.doc ? { ...found.doc, months: found.months } : reply.code(404).send(missing);
    },
  );

  // The site sends the visitor's own date, so there is one answer for each day of the year, and Vercel keeps them all.
  app.get<{ Querystring: { day: string } }>(
    '/day',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['day'],
          properties: { day: { type: 'string', pattern: '^(0[1-9]|1[0-2])-[0-3]\\d$' } },
        },
      },
    },
    async (req, reply) => {
      const { day } = req.query;
      if (!isDay(day)) return reply.code(404).send(missing);
      const { rows } = await db.query<Dated>(DAY, [day]);
      const records = rows.map((r) => ({ id: r.id, title: r.title, year: r.year, various: r.various, by: r.by }));
      return { day, records, picks: highlights(rows) };
    },
  );

  // Everything "Surprise me" can open. The site picks, because Vercel would keep one random answer for everybody.
  app.get('/surprises', async () => (await db.query(SURPRISES)).rows[0]);

  app.get<{ Querystring: { kind: string; name: string; id: number } }>(
    '/group',
    {
      schema: {
        querystring: {
          type: 'object',
          required: ['kind'],
          properties: {
            kind: { enum: ['era', 'genre', 'style', 'label', 'studio'] },
            name: { type: 'string', maxLength: 100, default: '' },
            id: { type: 'integer', minimum: -2147483648, maximum: 2147483647, default: 0 },
          },
        },
      },
    },
    async (req, reply) => {
      // A decade, label or studio goes by its ID, a genre or style by its name. The site sends both, and they have to agree.
      const { kind, name, id: given } = req.query;
      const agree =
        kind === 'genre' || kind === 'style'
          ? given === 0
          : ['', String(given), given === 0 ? 'unknown' : ''].includes(name);
      if (!agree) return reply.code(404).send(missing);
      const [group] = await newerRows(GROUP(kind), [kind, name, given]);
      if (!group?.records) return reply.code(404).send(missing);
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
      if (ends.length < 2) return reply.code(404).send(missing);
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

  // The only address that takes something in. It never touches the database.
  // subject: a box that visitors can't see. Only a robot fills it in, and it hears that all went well.
  app.post<{ Body: Message & { subject?: string } }>(
    '/contact',
    {
      bodyLimit: 32_768,
      schema: {
        body: {
          type: 'object',
          required: ['name', 'email', 'message'],
          properties: {
            name: { type: 'string', maxLength: 100, pattern: '\\S' },
            email: { type: 'string', maxLength: 200, format: 'email' },
            message: { type: 'string', maxLength: 5000, pattern: '\\S' },
            subject: { type: 'string' },
          },
        },
      },
    },
    async (req, reply) => {
      const { subject, ...message } = req.body;
      if (subject) return reply.code(204).send();
      if (!post) throw new Error('The contact form needs RESEND_API_KEY and CONTACT_TO');
      await post(message);
      return reply.code(204).send();
    },
  );

  return app;
}
