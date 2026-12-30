import Fastify, { type FastifyServerOptions } from 'fastify';
import type { Pool } from 'pg';

const id = { type: 'integer', minimum: 1, maximum: 2147483647 } as const;
const idParams = { type: 'object', required: ['id'], properties: { id } } as const;

// Every query reads visible releases only, and shows duplicate profiles as one person.

// Discogs files self-released records under "Not On Label", which is not a label to browse.
const REAL_LABEL = `l.name not like 'Not On Label%'`;
const LABEL_NAME = `regexp_replace(l.name, '\\s\\(\\d+\\)$', '')`;

const SEARCH = `
with names as (
  select coalesce(al.artist_id, c.artist_id) as id, n.name
  from credits c join artists a on a.id = c.artist_id
  left join artist_aliases al on al.alias_id = c.artist_id,
  lateral (values (a.display_name), (c.credited_as)) n(name)
  union
  select coalesce(al.artist_id, v.artist_id), v.name from name_variations v left join artist_aliases al on al.alias_id = v.artist_id
), scored as (
  select 'artist' as type, a.id, a.display_name as name, null::smallint as year, max(s.score) as score
  from names n join artists a on a.id = n.id, lateral (select ${score('n.name')}) s(score)
  where n.id in (select artist_id from links) group by a.id
  union all
  select 'release', r.id, r.title, r.year, s.score from releases r join albums al on al.album_id = r.id and al.release_id = r.id, lateral (select ${score('r.title')}) s(score)
  union all
  select 'label', l.id, n.name, null, s.score from labels l, lateral (select ${LABEL_NAME}) n(name), lateral (select ${score('n.name')}) s(score)
  where ${REAL_LABEL} and l.id in (select label_id from release_labels join visible_releases v on v.id = release_id)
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
  (select coalesce(json_agg(json_build_object('id', case when k.id in (select artist_id from links) then k.id end, 'name', k.name) order by k.name), '[]') from (
    select distinct on (coalesce(al.artist_id, d.alias_id)) coalesce(al.artist_id, d.alias_id) as id, coalesce(x.display_name, regexp_replace(d.name, '\\s\\(\\d+\\)$', '')) as name
    from discogs_aliases d join profiles p on p.id = d.artist_id
    left join artist_aliases al on al.alias_id = d.alias_id left join artists x on x.id = coalesce(al.artist_id, d.alias_id)
    where d.alias_id not in (select id from profiles)) k) as "alsoKnownAs",
  (select coalesce(json_agg(json_build_object('id', o.id, 'name', o.display_name, 'reason', d.reason) order by o.display_name, o.id), '[]')
   from possible_duplicates d join artists o on o.id in (d.a_id, d.b_id) and o.id <> a.id where a.id in (d.a_id, d.b_id)) as "possibleDuplicates",
  (select json_agg(x order by x.year, x.title, x.id) from (
    select r.id, r.master_id as "masterId", r.title, r.year, json_agg(json_build_object(${CREDIT}) order by c.id) as credits
    from credits c join profiles p on p.id = c.artist_id join visible_releases r on r.id = c.release_id
    group by r.id, r.master_id, r.title, r.year) x) as releases,
  (select coalesce(json_agg(json_build_object('id', case when m.id in (select artist_id from links) then m.id end, 'name', m.name) order by m.name), '[]') from (
    select distinct on (coalesce(al.artist_id, b.member_id)) coalesce(al.artist_id, b.member_id) as id, coalesce(x.display_name, regexp_replace(b.name, '\\s\\(\\d+\\)$', '')) as name
    from members b join profiles p on p.id = b.band_id
    left join artist_aliases al on al.alias_id = b.member_id left join artists x on x.id = coalesce(al.artist_id, b.member_id)) m) as members,
  (select coalesce(json_agg(json_build_object('id', b.id, 'name', b.display_name) order by b.display_name), '[]') from artists b
   where b.id in (select band_id from members where member_id in (select id from profiles)) and b.id in (select artist_id from links)) as "memberOf"
from artists a join me using (id) where a.id in (select artist_id from links)`;

const RELEASE = `
select r.id, r.master_id as "masterId", r.title, r.year, r.released, r.country, r.formats,
  (select json_agg(json_build_object('id', l.id, 'name', l.name, 'catalogNumber', rl.catalog_number) order by l.id, rl.catalog_number)
   from release_labels rl join labels l on l.id = rl.label_id where rl.release_id = r.id) as labels,
  (select coalesce(json_agg(json_build_object('name', l.name, 'role', rc.role) order by rc.role), '[]')
   from release_companies rc join labels l on l.id = rc.label_id where rc.release_id = r.id) as companies,
  (select coalesce(json_agg(json_build_object('artistId', a.id, 'name', coalesce(a.display_name, c.credited_as), ${CREDIT}) order by c.id), '[]')
   from credits c left join artist_aliases al on al.alias_id = c.artist_id
   left join artists a on a.id = coalesce(al.artist_id, c.artist_id) and a.flag is distinct from 'placeholder'
   where c.release_id = r.id) as credits,
  (select coalesce(json_agg(json_build_object('id', v.id, 'title', v.title, 'year', v.year, 'country', v.country, 'formats', v.formats) order by v.year, v.id), '[]')
   from visible_releases v where v.master_id = r.master_id and v.id <> r.id) as versions
from visible_releases r where r.id = $1`;

const CANONICAL = `
select coalesce(al.artist_id, x.id) as id from unnest($1::int[]) with ordinality x(id, n)
left join artist_aliases al on al.alias_id = x.id
where coalesce(al.artist_id, x.id) in (select artist_id from links) order by x.n`;

/** Bands and members that are both on the map, with duplicate profiles merged. `shown` holds the artists in links. */
const memberships = (shown: string) => `
select distinct b.id as "bandId", p.id as "memberId" from members m
left join artist_aliases x on x.alias_id = m.band_id left join artist_aliases y on y.alias_id = m.member_id,
lateral (select coalesce(x.artist_id, m.band_id) as id) b, lateral (select coalesce(y.artist_id, m.member_id) as id) p
where b.id <> p.id and b.id in (select artist_id from ${shown}) and p.id in (select artist_id from ${shown})`;

// Walks artist -> release -> artist, or straight between a band and its member, one step at a time. "union" drops repeats, so each
// step costs at most one pass over the links. Releases are negative so both fit one column.
// ponytail: always walks all 20 steps (at least 10 people). Stop early if step 6 makes this slow.
const ROUTE = `
with recursive shown as materialized (
  select * from links
), edges as materialized (
  select x.a, x.b, l.verified from shown l join albums al using (release_id),
  lateral (values (l.artist_id, -l.release_id), (-l.release_id, l.artist_id)) x(a, b)
  where not ($3::boolean and al.compilation)
  union all
  select x.a, x.b, true from (${memberships('shown')}) m, lateral (values (m."bandId", m."memberId"), (m."memberId", m."bandId")) x(a, b)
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

const DUPLICATES = `
select json_build_object('id', a.id, 'name', a.display_name) as a, json_build_object('id', b.id, 'name', b.display_name) as b, d.reason
from possible_duplicates d join artists a on a.id = d.a_id join artists b on b.id = d.b_id order by a.display_name, b.display_name, a.id, b.id`;

// Everything the map draws, one entry per album.
// to_jsonb reads genres and styles without failing on a database that was loaded before they existed.
const GRAPH_ALBUMS = `
with al as materialized (
  select * from albums
), versions as (
  select al.album_id, min(x.year) as year, json_agg(x.id order by x.id) as versions
  from al join releases x on x.id = al.release_id group by 1
), tags as (
  select al.album_id, json_agg(distinct t.name) filter (where t.kind = 'genres') as genres, json_agg(distinct t.name) filter (where t.kind = 'styles') as styles
  from al join releases x on x.id = al.release_id, lateral (
    select k.kind, jsonb_array_elements_text(to_jsonb(x)->k.kind) as name from (values ('genres'), ('styles')) k(kind)) t group by 1
), labelled as (
  select al.album_id, json_agg(distinct rl.label_id) as labels from al join release_labels rl using (release_id) join labels l on l.id = rl.label_id where ${REAL_LABEL} group by 1
)
select r.id, r.title, al.compilation, v.year, v.versions, coalesce(t.genres, '[]') as genres, coalesce(t.styles, '[]') as styles, coalesce(l.labels, '[]') as labels
from al join releases r on r.id = al.release_id join versions v on v.album_id = r.id
left join tags t on t.album_id = r.id left join labelled l on l.album_id = r.id where al.album_id = al.release_id order by r.id`;

const GRAPH_LABELS = `
select l.id, ${LABEL_NAME} as name from labels l
where ${REAL_LABEL} and l.id in (select label_id from release_labels join visible_releases v on v.id = release_id) order by l.id`;

const GRAPH_LINKS = `
select a.id as "artistId", a.display_name as name, al.album_id as "albumId", bool_or(c.kind = 'main') as main, bool_or(c.kind = 'track') as track,
       coalesce(array_agg(distinct c.role) filter (where c.role is not null), '{}') as roles, bool_or(c.verified) as verified
from credits c join albums al on al.release_id = c.release_id
left join artist_aliases x on x.alias_id = c.artist_id
join artists a on a.id = coalesce(x.artist_id, c.artist_id) and a.flag is distinct from 'placeholder'
group by a.id, al.album_id order by a.id, al.album_id`;

// What Discogs says about each artist on the map, with duplicate profiles merged.
const GRAPH_BANDS = `
select coalesce(al.artist_id, a.id) as id, bool_or(a.is_band) as band, bool_or(a.in_band) as "inBand"
from artists a left join artist_aliases al on al.alias_id = a.id
where (a.is_band or a.in_band) and coalesce(al.artist_id, a.id) in (select artist_id from links) group by 1 order by 1`;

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

  app.get('/duplicates', async () => ({ pairs: (await db.query(DUPLICATES)).rows }));

  app.get('/graph', async () => {
    const [albums, labels, links, bands, members, source] = await Promise.all([GRAPH_ALBUMS, GRAPH_LABELS, GRAPH_LINKS, GRAPH_BANDS, `${memberships('links')} order by 1, 2`, 'select month from source'].map((sql) => db.query(sql)));
    return { month: source!.rows[0]?.month ?? null, albums: albums!.rows, labels: labels!.rows, links: links!.rows, bands: bands!.rows, members: members!.rows };
  });

  // An empty list means the two are not connected.
  app.get<{ Querystring: { from: number; to: number; skipCompilations: boolean } }>('/route', {
    schema: { querystring: { type: 'object', required: ['from', 'to'], properties: { from: id, to: id, skipCompilations: { type: 'boolean', default: false } } } },
  }, async (req, reply) => {
    const ends = (await db.query(CANONICAL, [[req.query.from, req.query.to]])).rows;
    if (ends.length < 2) return reply.code(404).send({ statusCode: 404, error: 'Not Found', message: 'Not in the atlas' });
    return { steps: (await db.query(ROUTE, [ends[0].id, ends[1].id, req.query.skipCompilations])).rows };
  });

  return app;
}
