import Fastify, { type FastifyServerOptions } from 'fastify';
import type { Pool } from 'pg';

const id = { type: 'integer', minimum: 1, maximum: 2147483647 } as const;
const idParams = { type: 'object', required: ['id'], properties: { id } } as const;

// Every query reads visible releases only, and shows duplicate profiles as one person.

const SEARCH = `
with names as (
  select coalesce(al.artist_id, c.artist_id) as id, n.name
  from credits c join artists a on a.id = c.artist_id
  left join artist_aliases al on al.alias_id = c.artist_id,
  lateral (values (a.display_name), (c.credited_as)) n(name)
), albums as (
  -- One result per album: the version with the most credits.
  select distinct on (coalesce(r.master_id, -r.id)) r.id, r.title, r.year
  from visible_releases r
  order by coalesce(r.master_id, -r.id), (select count(*) from credits c where c.release_id = r.id) desc, r.id
), scored as (
  select 'artist' as type, a.id, a.display_name as name, null::smallint as year, max(s.score) as score
  from names n join artists a on a.id = n.id, lateral (select ${score('n.name')}) s(score)
  where n.id in (select artist_id from links) group by a.id
  union all
  select 'release', r.id, r.title, r.year, s.score from albums r, lateral (select ${score('r.title')}) s(score)
)
select type, id, name, year from scored where score >= 0.4 order by score desc, name, id limit 20`;

/** Names starting with the text come first, then names containing it, then near misses. */
function score(name: string) {
  return `(case position(lower($1) in lower(${name})) when 0 then 0 when 1 then 2 else 1 end) + greatest(similarity($1, ${name}), word_similarity($1, ${name}))`;
}

const CREDIT = `'creditedAs', c.credited_as, 'kind', c.kind, 'role', c.role, 'roleDetail', c.role_detail, 'tracks', c.tracks, 'verified', c.verified`;

const ARTIST = `
with me as (select coalesce((select artist_id from artist_aliases where alias_id = $1), $1) as id),
profiles as (select id from me union select alias_id from artist_aliases where artist_id = (select id from me))
select a.id, a.display_name as name,
  (select coalesce(json_agg(p.display_name order by p.display_name), '[]') from artists p join profiles using (id) where p.id <> a.id) as "otherProfiles",
  (select json_agg(x order by x.year, x.title, x.id) from (
    select r.id, r.master_id as "masterId", r.title, r.year, json_agg(json_build_object(${CREDIT}) order by c.id) as credits
    from credits c join profiles p on p.id = c.artist_id join visible_releases r on r.id = c.release_id
    group by r.id, r.master_id, r.title, r.year) x) as releases
from artists a join me using (id) where a.id in (select artist_id from links)`;

const RELEASE = `
select r.id, r.master_id as "masterId", r.title, r.year, r.released, r.country, r.formats,
  (select json_agg(json_build_object('id', l.id, 'name', l.name, 'catalogNumber', rl.catalog_number) order by l.id, rl.catalog_number)
   from release_labels rl join labels l on l.id = rl.label_id where rl.release_id = r.id) as labels,
  (select coalesce(json_agg(json_build_object('artistId', a.id, 'name', coalesce(a.display_name, c.credited_as), ${CREDIT}) order by c.id), '[]')
   from credits c left join artist_aliases al on al.alias_id = c.artist_id
   left join artists a on a.id = coalesce(al.artist_id, c.artist_id) and a.flag is distinct from 'placeholder'
   where c.release_id = r.id) as credits,
  (select coalesce(json_agg(json_build_object('id', v.id, 'title', v.title, 'year', v.year, 'formats', v.formats) order by v.id), '[]')
   from visible_releases v where v.master_id = r.master_id and v.id <> r.id) as versions
from visible_releases r where r.id = $1`;

const CANONICAL = `
select coalesce(al.artist_id, x.id) as id from unnest($1::int[]) with ordinality x(id, n)
left join artist_aliases al on al.alias_id = x.id
where coalesce(al.artist_id, x.id) in (select artist_id from links) order by x.n`;

// Walks artist -> release -> artist, one step at a time. "union" drops repeats, so each
// step costs at most one pass over the links. Releases are negative so both fit one column.
// ponytail: always walks all 20 steps (10 records). Stop early if step 6 makes this slow.
const ROUTE = `
with recursive edges as materialized (
  select artist_id as a, -release_id as b, verified from links
  union all select -release_id, artist_id, verified from links
), walk as (
  select $1::int as node, 0 as depth
  union
  select e.b, w.depth + 1 from walk w join edges e on e.a = w.node where w.depth < 20
), dist as materialized (
  select node, min(depth) as depth from walk group by node
), back as (
  select node, depth, null::boolean as verified from dist where node = $2::int
  union all
  select p.a, b.depth - 1, p.verified from back b cross join lateral (
    select e.a, e.verified from edges e join dist d on d.node = e.a
    where e.b = b.node and d.depth = b.depth - 1 order by e.verified desc, abs(e.a) limit 1) p
  where b.depth > 0
)
select case when b.node > 0 then 'artist' else 'release' end as type, abs(b.node) as id,
       coalesce(a.display_name, r.title) as name, r.year, b.verified as "nextVerified"
from back b left join artists a on a.id = b.node left join releases r on r.id = -b.node
order by b.depth`;

export function buildApi(db: Pool, opts: FastifyServerOptions = {}) {
  const app = Fastify(opts);

  app.get<{ Querystring: { q: string } }>('/search', {
    schema: { querystring: { type: 'object', required: ['q'], properties: { q: { type: 'string', maxLength: 100, pattern: '\\S' } } } },
  }, async (req) => ({ results: (await db.query(SEARCH, [req.query.q.trim()])).rows }));

  for (const [path, sql] of [['/artists/:id', ARTIST], ['/releases/:id', RELEASE]] as const) {
    app.get<{ Params: { id: number } }>(path, { schema: { params: idParams } }, async (req, reply) => {
      const { rows } = await db.query(sql, [req.params.id]);
      return rows[0] ?? reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
    });
  }

  // An empty list means the two are not connected.
  app.get<{ Querystring: { from: number; to: number } }>('/route', {
    schema: { querystring: { type: 'object', required: ['from', 'to'], properties: { from: id, to: id } } },
  }, async (req, reply) => {
    const ends = (await db.query(CANONICAL, [[req.query.from, req.query.to]])).rows;
    if (ends.length < 2) return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
    return { steps: (await db.query(ROUTE, [ends[0].id, ends[1].id])).rows };
  });

  return app;
}
