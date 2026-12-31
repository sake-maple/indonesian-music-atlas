import Fastify, { type FastifyError, type FastifyServerOptions } from 'fastify';
import type { Pool, QueryResultRow } from 'pg';

const id = { type: 'integer', minimum: 1, maximum: 2147483647 } as const;
const idParams = { type: 'object', required: ['id'], properties: { id } } as const;

// Every query shows duplicate profiles as one person.

// Discogs files self-released records under "Not On Label", which is not a label to browse.
const REAL_LABEL = `l.name not like 'Not On Label%'`;
const LABEL_NAME = `regexp_replace(l.name, '\\s\\(\\d+\\)$', '')`;

/** A band member who performs one track is still a person. A solo artist with a record is an act. */
const KIND = (isBand: string, inBand: string, main: string, track: string) =>
  `case when ${isBand} then 'band' when ${main} or (${track} and not ${inBand}) then 'act' else 'person' end`;

// $1 is the text. One or two letters fit too many names, so then only names that start with them count.
const PATTERN = `replace(replace(replace($1, '\\', '\\\\'), '%', '\\%'), '_', '\\_') || '%'`;
const MATCH = (name: string, short: boolean) =>
  short ? `${name} ilike ${PATTERN}` : `(${name} % $1 or $1 <% ${name} or ${name} ilike '%' || ${PATTERN})`;
/** Names starting with the text come first, then names containing it, then near misses. */
const SCORE = (name: string) =>
  `(case position(lower($1) in lower(${name})) when 0 then 0 when 1 then 1 else 0.5 end + greatest(similarity($1, ${name}), word_similarity($1, ${name})))`;

// names has every spelling of everyone, from db/prepare.sql. The shown name counts for more than another spelling.
// Many records lift a name too, so the 200 best names are counted. Of the names that are exactly the text, the biggest is on top.
const SEARCH = (short: boolean) => `
with titles as materialized ( -- on its own, or PostgreSQL goes through every album instead of the index
  select r.id, r.title from releases r where ${MATCH('r.title', short)} and not $2::boolean
), scored as (
  select 'artist' as type, a.id, a.display_name as name, max(s.score) as score, (array_agg(n.name order by s.score desc, n.name))[1] as spelling
  from names n join artists a on a.id = n.id, lateral (select ${SCORE('n.name')} - case when n.name = a.display_name then 0 else 0.3 end) s(score)
  where ${MATCH('n.name', short)} group by a.id
  union all
  select 'release', r.id, r.title, ${SCORE('r.title')}, r.title
  from titles r join albums al on al.album_id = r.id and al.release_id = r.id
  union all
  select 'label', l.id, n.name, ${SCORE('n.name')}, n.name from labels l, lateral (select ${LABEL_NAME}) n(name)
  where ${MATCH('n.name', short)} and ${REAL_LABEL} and l.id in (select label_id from release_labels) and not $2::boolean
), best as (
  select *, lower(spelling) = lower($1) as exact from scored order by exact desc, score desc, name, id limit 200
), counted as (
  select b.*, w.records, score + case when exact then 0.3 else 0 end + 0.2 * ln(greatest(w.records, 1)) as total from best b, lateral (
    select count(distinct al.album_id)::int as records from (
      select release_id from links where b.type = 'artist' and artist_id = b.id
      union all select release_id from release_labels where b.type = 'label' and label_id = b.id) o join albums al using (release_id)) w
), hit as (
  select *, exact and rank() over (partition by exact order by total desc) = 1 as top from counted order by top desc, total desc, name, id limit 20
)
select s.type, s.id, s.name, case s.type when 'release' then 'record' when 'label' then 'label' else k.kind end as kind,
  case when s.type <> 'release' then s.records end as records, y.first as year, y.last as "lastYear",
  case when s.type = 'artist' and position(lower($1) in lower(s.name)) = 0 and position(lower($1) in lower(s.spelling)) > 0 then s.spelling end as spelling, m.by
from hit s
left join lateral (
  select ${KIND('bool_or(p.is_band)', 'bool_or(p.in_band)', "bool_or(c.kind = 'main')", "bool_or(c.kind = 'track')")} as kind
  from (select s.id union all select alias_id from artist_aliases where artist_id = s.id) o join artists p on p.id = o.id
  left join credits c on c.artist_id = p.id and c.kind <> 'credit'
  where s.type = 'artist') k on true
left join lateral (
  select min(year) as first, max(year) as last from (
    select min(r.year) as year from (
      select al.album_id from links l join albums al using (release_id) where s.type = 'artist' and l.artist_id = s.id
      union select al.album_id from release_labels l join albums al using (release_id) where s.type = 'label' and l.label_id = s.id
      union select s.id where s.type = 'release') o join albums al using (album_id) join releases r on r.id = al.release_id group by al.album_id) x) y on true
left join lateral (
  select json_agg(name order by name) as by from (
    select distinct coalesce(x.display_name, a.display_name) as name from credits c join artists a on a.id = c.artist_id
    left join artist_aliases al on al.alias_id = a.id left join artists x on x.id = al.artist_id
    where s.type = 'release' and c.release_id = s.id and c.kind = 'main' and a.flag is distinct from 'placeholder') t) m on true
order by s.top desc, s.total desc, s.name, y.first nulls last, s.id`;

/** Genres and styles whose name contains the text, or starts with one or two letters, the three most common of each. */
const TAGS = (short: boolean) => `
select type, null as id, name, null as year, type as kind from (
  select t.type, t.name, count(*) as n, row_number() over (partition by t.type order by count(*) desc, t.name) as place
  from releases r, lateral (select 'genre' as type, unnest(r.genres) as name union all select 'style', unnest(r.styles)) t
  where position(lower($1) in lower(t.name)) ${short ? '= 1' : '> 0'} group by 1, 2) x
where place <= 3 order by type, place`;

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
    select r.id, r.master_id as "masterId", (select album_id from albums where release_id = r.id) as "albumId", r.title, r.year, json_agg(json_build_object(${CREDIT}) order by c.id) as credits
    from credits c join profiles p on p.id = c.artist_id join releases r on r.id = c.release_id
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
  coalesce(to_jsonb(r)->'songs', '[]') as songs, -- read this way, it also works until the database has the column
  (select coalesce(json_agg(distinct g), '[]') from releases v, unnest(v.genres) g where v.id = r.id or v.master_id = r.master_id) as genres,
  (select coalesce(json_agg(distinct s), '[]') from releases v, unnest(v.styles) s where v.id = r.id or v.master_id = r.master_id) as styles,
  (select json_agg(json_build_object('id', case when ${REAL_LABEL} then l.id end, 'name', case when ${REAL_LABEL} then ${LABEL_NAME} else l.name end, 'catalogNumber', rl.catalog_number) order by l.id, rl.catalog_number)
   from release_labels rl join labels l on l.id = rl.label_id where rl.release_id = r.id) as labels,
  (select coalesce(json_agg(json_build_object('artistId', a.id, 'name', coalesce(a.display_name, c.credited_as), ${CREDIT}) order by c.id), '[]')
   from credits c left join artist_aliases al on al.alias_id = c.artist_id
   left join artists a on a.id = coalesce(al.artist_id, c.artist_id) and a.flag is distinct from 'placeholder'
   where c.release_id = r.id) as credits,
  (select coalesce(json_agg(json_build_object('id', v.id, 'title', v.title, 'year', v.year, 'country', v.country, 'formats', v.formats) order by v.year, v.id), '[]')
   from releases v where v.master_id = r.master_id and v.id <> r.id) as versions,
  (with here as (select distinct l.artist_id as id from links l join albums al using (release_id) where al.album_id = (select album_id from albums where release_id = r.id)),
     mine as (select id, id as profile from here union select artist_id, alias_id from artist_aliases where artist_id in (select id from here))
   select coalesce(json_agg(json_build_object('a', a, 'b', b, 'alias', alias) order by a, b, alias desc), '[]') from (
    select d.a_id as a, d.b_id as b, false as alias from possible_duplicates d join here x on x.id = d.a_id join here y on y.id = d.b_id
    union select least(x.id, y.id), greatest(x.id, y.id), true from discogs_aliases d join mine x on x.profile = d.artist_id join mine y on y.profile = d.alias_id where x.id <> y.id) s) as "sameAs"
from releases r where r.id = $1`;

const CANONICAL = `
select a.id, a.display_name as name from unnest($1::int[]) with ordinality x(id, n)
left join artist_aliases al on al.alias_id = x.id join artists a on a.id = coalesce(al.artist_id, x.id)
where a.id in (select artist_id from links) order by x.n`;

// The site is updated a few minutes before the database, so until memberships from db/prepare.sql is there, this works it out.
// It can go once the live database has the table.
const MEMBERSHIPS = `(
  select distinct b.id as band_id, p.id as member_id from members m
  left join artist_aliases x on x.alias_id = m.band_id left join artist_aliases y on y.alias_id = m.member_id,
  lateral (select coalesce(x.artist_id, m.band_id) as id) b, lateral (select coalesce(y.artist_id, m.member_id) as id) p
  where b.id <> p.id and b.id in (select artist_id from links) and p.id in (select artist_id from links))`;
const withMemberships = <T extends QueryResultRow>(db: Pool, sql: string, values: unknown[]) =>
  db.query<T>(sql, values).catch((err) => {
    if (err.code !== '42P01') throw err; // no such table
    return db.query<T>(sql.replaceAll('from memberships', `from ${MEMBERSHIPS}`), values);
  });

// Every link of the artists in $1 and the releases in $2, and the bands and members of those artists.
// $3: leave out compilations, and say which songs an artist is on, unless one of their credits is for the whole record.
// $4: leave out people only credited on a later edition, such as a reissue's designer.
const ORIGINAL = `(not $4::boolean or (select min(e.year) >= min(e.year) filter (where k.artist_id is not null) or bool_or(e.year is null and k.artist_id is not null)
  from albums v join releases e on e.id = v.release_id left join links k on k.release_id = v.release_id and k.artist_id = l.artist_id where v.album_id = al.album_id) is not false)`;
const NEXT = `
select l.artist_id as artist, l.release_id as release, null::int as member, l.verified, c.main, c.songs
from links l join albums al using (release_id) cross join lateral (
  select coalesce(bool_or(c.kind = 'main'), false) as main, case when $3::boolean and bool_and(c.tracks is not null) then string_agg(distinct c.tracks, ', ') end as songs
  from credits c left join artist_aliases x on x.alias_id = c.artist_id where c.release_id = l.release_id and coalesce(x.artist_id, c.artist_id) = l.artist_id) c
where (l.artist_id = any($1::int[]) or l.release_id = any($2::int[])) and not ($3 and al.compilation) and ${ORIGINAL}
union all
select m.band_id, null, m.member_id, true, false, null from memberships m where m.band_id = any($1)
union all
select m.member_id, null, m.band_id, true, false, null from memberships m where m.member_id = any($1)`;

const STEPS = `
select case when n.id > 0 then 'artist' else 'release' end as type, abs(n.id) as id, coalesce(a.display_name, r.title) as name, r.year
from unnest($1::int[]) with ordinality n(id, place) left join artists a on a.id = n.id left join releases r on r.id = -n.id order by n.place`;

interface Stop {
  type: string;
  id: number;
  name: string;
  year: number | null;
  nextVerified: boolean | null;
}

/** Whether two lists of songs, as written on Discogs, have one in common: "A1, B2 to B4" and "B3" do. A position such as "1-3" is song 3 of disc 1. */
export function shareSong(a: string, b: string): boolean {
  const spans = (text: string) =>
    text.split(/[,;&]/).map((part) => {
      const range = /^(\S{1,8}) to (\S{1,8})$/i.exec(part.trim()) ?? /^([a-z]\d+) ?- ?([a-z]\d+)$/i.exec(part.trim());
      return range ? ([range[1]!, range[2]!] as const) : ([part.trim(), part.trim()] as const);
    });
  const others = spans(b);
  return spans(a).some(([from, to]) =>
    others.some(([start, end]) => ORDER.compare(from, end) <= 0 && ORDER.compare(start, to) <= 0),
  );
}
const ORDER = new Intl.Collator('en', { numeric: true });

interface Way {
  from: string;
  release: number;
  main: boolean;
  verified: boolean;
} // release 0 is a place in a band. main: it leads to the record's main artist
interface Side {
  seen: Map<string, { depth: number; ways: Way[] }>;
  edge: string[];
  depth: number;
}
const number = (stop: string) => parseInt(stop.slice(1), 10);
/** Only a record's main artist links two of its guests. Its designer doesn't. */
const mayReturn = (release: number) => (w: Way) => !w.release || w.release !== release || w.main;

/** Every way back from a stop to the end of its side, the best first: verified links, then a shared record over a shared band. */
function* back(side: Side, stop: string, used = 0): Generator<Way[]> {
  const ways = side.seen.get(stop)!.ways;
  if (!ways.length) yield [];
  for (const way of ways
    .filter((w) => stop[0] === 'r' || mayReturn(used)(w))
    .sort(
      (a, b) =>
        Number(b.verified) - Number(a.verified) ||
        Number(!!b.release) - Number(!!a.release) ||
        number(a.from) - number(b.from),
    )) {
    for (const rest of back(side, way.from, way.release)) yield [way, ...rest];
  }
}

/** The first way through this stop from end to end that visits nobody twice. */
function through(sides: Side[], stop: string): [Way[], Way[]] | undefined {
  let tries = 500; // two busy stops can have far more ways than are worth trying
  for (const start of back(sides[0]!, stop))
    for (const end of back(sides[1]!, stop, start[0]?.release)) {
      const stops = [...start, ...end].map((w) => w.from).concat(stop),
        artists = stops.filter((s) => s[0] === 'a');
      if (new Set(artists).size === artists.length) return [start, end];
      if (!--tries) return undefined;
    }
  return undefined;
}

/**
 * The shortest route between two artists, through original credits if it can. Searches from both ends, always the smaller side, until the two meet.
 * Stops are "a12" for an artist, "r34" for a release, or "r34/B1, B2" for a release reached by someone who is only on those songs.
 * From there it only leads to people who share a song or are on the whole record.
 */
async function findRoute(
  db: Pool,
  from: number,
  to: number,
  skipCompilations: boolean,
  originals = true,
): Promise<Stop[]> {
  const sides = [from, to].map((end): Side => ({
    seen: new Map([[`a${end}`, { depth: 0, ways: [] }]]),
    edge: [`a${end}`],
    depth: 0,
  }));
  let middle = `a${from}`,
    found: [Way[], Way[]] | undefined = from === to ? [[], []] : undefined;
  while (!found) {
    const [near, far] =
      sides[0]!.edge.length <= sides[1]!.edge.length ? [sides[0]!, sides[1]!] : [sides[1]!, sides[0]!];
    const artists = new Set(near.edge.filter((s) => s[0] === 'a').map(number)),
      releases = new Map<number, string[]>(),
      next = new Map<string, Way[]>();
    for (const s of near.edge) if (s[0] === 'r') releases.set(number(s), [...(releases.get(number(s)) ?? []), s]);
    const reach = (stop: string, way: Way) => {
      if (!near.seen.has(stop)) next.set(stop, [...(next.get(stop) ?? []), way]);
    };
    const { rows } = await withMemberships<{
      artist: number;
      release: number | null;
      member: number | null;
      verified: boolean;
      main: boolean;
      songs: string | null;
    }>(db, NEXT, [[...artists], [...releases.keys()], skipCompilations, originals]);
    for (const { artist, release, member, verified, main, songs } of rows) {
      const stop = `a${artist}`;
      if (!release) {
        reach(`a${member}`, { from: stop, release: 0, main: false, verified });
        continue;
      }
      const ways = near.seen.get(stop)?.ways;
      if (artists.has(artist) && (!ways!.length || ways!.some(mayReturn(release))))
        reach(`r${release}${songs ? `/${songs}` : ''}`, { from: stop, release, main: false, verified });
      for (const s of releases.get(release) ?? [])
        if (!songs || !s.includes('/') || shareSong(songs, s.slice(s.indexOf('/') + 1)))
          reach(stop, { from: s, release, main, verified });
    }
    near.depth++;
    near.edge = [...next.keys()];
    if (!near.edge.length) return originals ? findRoute(db, from, to, skipCompilations, false) : [];
    for (const [stop, ways] of next) near.seen.set(stop, { depth: near.depth, ways });
    for (middle of near.edge
      .filter((s) => s[0] === 'a' && far.seen.has(s))
      .sort((a, b) => far.seen.get(a)!.depth - far.seen.get(b)!.depth || number(a) - number(b))) {
      found = through(sides, middle);
      if (found) break;
    }
  }
  const [start, end] = found;
  const signed = (stop: string) => (stop[0] === 'a' ? 1 : -1) * number(stop);
  const ids = [...start.map((w) => signed(w.from)).reverse(), signed(middle), ...end.map((w) => signed(w.from))];
  const verified = [...start.map((w) => w.verified).reverse(), ...end.map((w) => w.verified)];
  return (await db.query(STEPS, [ids])).rows.map((s, i) => ({ ...s, nextVerified: verified[i] ?? null }));
}

// $1: part of either name, or nothing for all. $2: pairs to skip. Two profiles on one record are the likeliest to be one person, so they come first.
const DUPLICATES = `
with found as materialized (
  select a.id as a_id, a.display_name as a_name, b.id as b_id, b.display_name as b_name, d.reason
  from possible_duplicates d join artists a on a.id = d.a_id join artists b on b.id = d.b_id
  where strpos(lower(a.display_name), lower($1)) > 0 or strpos(lower(b.display_name), lower($1)) > 0
), part as (
  select * from found order by reason not like '%on the same record', a_name, b_name, a_id, b_id limit 100 offset $2
)
select (select count(*)::int from found) as total, coalesce(json_agg(json_build_object(
  'a', json_build_object('id', a_id, 'name', a_name), 'b', json_build_object('id', b_id, 'name', b_name), 'reason', reason)
  order by reason not like '%on the same record', a_name, b_name, a_id, b_id), '[]') as pairs from part`;

// What the map draws, one entry per album. $1: artists and $2: releases to show, or null for the whole map.
// $3: also show everything linked to them. $4: also count what the artists did under their Discogs aliases, for a story.
// creditedAs: the alias, if the first version that credits the artist uses that name.
// edition: the year of the first version that credits the artist, when the album is older than that.
// The kind and number of links of an artist count the whole atlas, not just this part.
const MAP = `
with member as materialized (
  select m.band_id as "bandId", m.member_id as "memberId" from memberships m
), open_artists as materialized (
  select distinct coalesce(x.artist_id, o.id) as id from unnest($1::int[]) o(id) left join artist_aliases x on x.alias_id = o.id
), open_albums as materialized (
  select distinct album_id as id from albums where release_id = any($2::int[])
), shown_artists as materialized (
  select artist_id as id from links where $1::int[] is null
  union select id from open_artists
  union select l.artist_id from links l join albums al using (release_id) where $3 and al.album_id in (select id from open_albums)
  union select "bandId" from member where $3 and "memberId" in (select id from open_artists)
  union select "memberId" from member where $3 and "bandId" in (select id from open_artists)
), shown_albums as materialized (
  select album_id as id from albums where $1::int[] is null
  union select id from open_albums
  union select al.album_id from links l join albums al using (release_id) where $3 and l.artist_id in (select id from open_artists)
), own as (
  select id as profile, id from shown_artists union all select alias_id, artist_id from artist_aliases where artist_id in (select id from shown_artists)
), profiles as (
  select profile, id, null as name from own
  union select d.alias_id, own.id, x.display_name from own join discogs_aliases d on d.artist_id = own.profile join artists x on x.id = d.alias_id
  where $4 and d.alias_id not in (select profile from own)
), credited as materialized (
  select p.id as artist_id, al.album_id, bool_or(c.kind = 'main') as main, bool_or(c.kind = 'track') as track,
         coalesce(array_agg(distinct c.role) filter (where c.role is not null), '{}') as roles, bool_or(c.verified) as verified,
         case when not bool_or(r.year is null) then min(r.year) end as year,
         (array_agg(p.name order by r.year, p.name nulls first))[1] as credited_as
  from profiles p join credits c on c.artist_id = p.profile join albums al on al.release_id = c.release_id join releases r on r.id = c.release_id group by 1, 2
), first_year as (
  select al.album_id, min(r.year) as first from albums al join releases r on r.id = al.release_id where al.album_id in (select id from shown_albums) group by 1
), links_of as (
  select artist_id as id, count(*) as links, bool_or(main) as main, bool_or(track) as track from credited group by 1
), bands_of as (
  select e.id, count(*) as links from member m, lateral (values (m."bandId"), (m."memberId")) e(id) group by 1
), profile as (
  select coalesce(x.artist_id, p.id) as id, bool_or(p.is_band) as is_band, bool_or(p.in_band) as in_band
  from artists p left join artist_aliases x on x.alias_id = p.id where coalesce(x.artist_id, p.id) in (select id from shown_artists) group by 1
)
select
  (select coalesce(json_agg(json_build_object('id', r.id, 'title', r.title, 'year', v.year, 'versions', v.versions) order by r.id), '[]')
   from (select al.album_id, min(x.year) as year, json_agg(x.id order by x.id) as versions from albums al join releases x on x.id = al.release_id
         where al.album_id in (select id from shown_albums) group by 1) v join releases r on r.id = v.album_id) as albums,
  (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.display_name, 'links', l.links + coalesce(b.links, 0),
     'type', ${KIND('p.is_band', 'p.in_band', 'l.main', 'l.track')}) order by a.id), '[]')
   from links_of l join artists a using (id) join profile p using (id) left join bands_of b using (id)) as artists,
  (select coalesce(json_agg(json_build_object('artistId', artist_id, 'albumId', album_id, 'main', main, 'track', track, 'roles', roles, 'verified', verified,
     'edition', case when year > first then year end, 'creditedAs', credited_as) order by artist_id, album_id), '[]')
   from credited join first_year using (album_id)) as links,
  (select coalesce(json_agg(m order by m."bandId", m."memberId"), '[]') from member m
   where m."bandId" in (select id from shown_artists) and m."memberId" in (select id from shown_artists)) as members`;

// The lines of the whole map between these acts ($1): they share a record or a person, in any year.
const NEAR = `
with act as materialized (
  select o.place - 1 as place, (o.act->>0)::int as id from whole_map, jsonb_array_elements(doc::jsonb->'acts') with ordinality o(act, place) where (o.act->>0)::int = any($1::int[])
)
select coalesce(json_agg(json_build_array(a.id, b.id) order by a.place, b.place), '[]') as near
from whole_map, jsonb_array_elements(doc::jsonb->'lines') l(line) join act a on a.place = (line->>0)::int join act b on b.place = (line->>1)::int`;

// Albums with the earliest year of any version, and who released them.
const ALBUM_YEARS = `
al as materialized (
  select * from albums
), album as materialized (
  select al.album_id as id, min(x.year) as year from al join releases x on x.id = al.release_id group by 1
), released as materialized (
  select distinct coalesce(x.artist_id, c.artist_id) as artist_id, al.album_id
  from credits c join al on al.release_id = c.release_id join artists a on a.id = c.artist_id and a.flag is distinct from 'placeholder'
  left join artist_aliases x on x.alias_id = c.artist_id where c.kind = 'main'
)`;

// The opening page. Acts to start from: for each decade the two on the most compilations, which are the names people
// know, so no list has to be kept by hand. An act belongs to the decade most of its records are from.
const START = `
with ${ALBUM_YEARS}, act as (
  select r.artist_id as id, mode() within group (order by album.year / 10 * 10) as decade, count(*) as records
  from released r join album on album.id = r.album_id where album.year is not null group by 1 having count(*) >= 3
), heard as (
  select coalesce(x.artist_id, c.artist_id) as id, count(distinct al.album_id) as compilations
  from credits c join al on al.release_id = c.release_id left join artist_aliases x on x.alias_id = c.artist_id
  where c.kind = 'track' and al.compilation group by 1
), ranked as (
  select act.*, compilations, row_number() over (partition by decade order by coalesce(compilations, 0) desc, records desc, id) as place
  from act left join heard using (id)
)
select (select month from source) as month,
  (select json_agg(d order by d.decade nulls last) from (select year / 10 * 10 as decade, count(*) as records from album group by 1) d) as decades,
  (select coalesce(json_agg(name order by n desc, name), '[]') from (
    select g as name, count(distinct al.album_id) as n from al join releases r on r.id = al.release_id, unnest(r.genres) g group by 1 order by 2 desc, 1 limit 8) t) as genres,
  (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.display_name, 'decade', k.decade) order by k.decade, k.place), '[]')
   from ranked k join artists a using (id) where k.place = 1 or (k.place = 2 and k.compilations > 0)) as starts`;

// Albums with something in common, and the acts that released them. $1: kind, $2: genre or style, $3: decade or label.
// The totals count everything. The lists stop at 100, because a genre can hold thousands.
const GROUP = `
with ${ALBUM_YEARS}, picked as materialized (
  select id, year from album where case $1
    when 'era' then coalesce(year / 10 * 10, 0) = $3::int
    when 'label' then id in (select al.album_id from al join release_labels rl using (release_id) join labels l on l.id = rl.label_id where l.id = $3 and ${REAL_LABEL})
    when 'genre' then id in (select al.album_id from al join releases r on r.id = al.release_id where $2 = any(r.genres))
    else id in (select al.album_id from al join releases r on r.id = al.release_id where $2 = any(r.styles)) end
), act as (
  select artist_id as id, count(*)::int as records from released where album_id in (select id from picked) group by 1
), listed as (
  select p.id, r.title, p.year from picked p join releases r using (id) where $1 = 'label' or p.id not in (select album_id from released)
)
select case $1 when 'era' then case $3 when 0 then 'Year unknown' else $3 || 's' end
    when 'label' then (select ${LABEL_NAME} from labels l where l.id = $3) else $2 end as name,
  (select count(*)::int from picked) as records, (select count(*)::int from act) as "actCount", (select count(*)::int from listed) as "listedCount",
  (select coalesce(json_agg(x order by x.records desc, x.name, x.id), '[]') from (
    select a.id, a.display_name as name, act.records from act join artists a using (id) order by act.records desc, a.display_name, a.id limit 100) x) as acts,
  (select coalesce(json_agg(x order by x.year nulls last, x.title, x.id), '[]') from (select * from listed order by year nulls last, title, id limit 100) x) as listed,
  (select coalesce(json_agg(name order by n desc, name), '[]') from (
    select s as name, count(distinct al.album_id) as n from al join releases r on r.id = al.release_id, unnest(r.styles) s
    where $1 = 'genre' and al.album_id in (select id from picked) group by 1 order by 2 desc, 1 limit 10) t) as styles`;

type Ids = number[] | null;
interface MapRow {
  albums: { id: number; title: string; year: number | null; versions: number[] }[];
  artists: { id: number; name: string; type: string; links: number }[];
  links: { artistId: number; albumId: number; main: boolean; track: boolean; roles: string[]; verified: boolean }[];
  members: { bandId: number; memberId: number }[];
}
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

/** These artists and releases, or everything. */
export const readMap = async (
  db: Pool,
  artists: Ids = null,
  releases: Ids = null,
  neighbours = false,
  aliases = false,
): Promise<MapRow> => (await withMemberships<MapRow>(db, MAP, [artists, releases, neighbours, aliases])).rows[0]!;

async function findNames(db: Pool, short: boolean, values: [string, boolean]) {
  const client = await db.connect();
  try {
    await client.query(
      'begin; set local pg_trgm.similarity_threshold = 0.4; set local pg_trgm.word_similarity_threshold = 0.4',
    );
    return await client.query(SEARCH(short), values);
  } finally {
    await client.query('rollback').finally(() => client.release());
  }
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
