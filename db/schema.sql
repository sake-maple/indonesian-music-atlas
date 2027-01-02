-- Every load rebuilds these tables from data/ and db/manual.sql.
-- Edits made directly in the database are lost: put them in db/manual.sql.
-- npm run db:load builds them in a schema of their own, next, while the site reads the old ones. db/swap.sql trades places.
create extension if not exists pg_trgm schema public;
create extension if not exists fuzzystrmatch schema public;  -- levenshtein, for possible duplicates

-- links and albums are views here, and tables after db/prepare.sql.
create table artists (
  id   integer primary key check (id > 0),  -- Discogs ID
  name text not null,                       -- Discogs profile name, including any "(8)"
  display_name text not null generated always as (regexp_replace(name, '\s\(\d+\)$', '')) stored,
  flag text check (flag = 'placeholder'),   -- not a real artist, such as "Various"
  is_band boolean not null default false,   -- Discogs lists members
  in_band boolean not null default false    -- Discogs lists this artist as a member somewhere
);
create index on artists using gin (display_name gin_trgm_ops);

-- Duplicate Discogs profiles, merged by hand: alias_id is shown as artist_id. Not Discogs' own aliases.
create table artist_aliases (
  alias_id  integer primary key references artists,
  artist_id integer not null references artists,
  check (alias_id <> artist_id)
);

-- Other spellings on the same profile (ANV on Discogs). Never a duplicate by itself.
create table name_variations (
  artist_id integer not null references artists,
  name      text not null,
  primary key (artist_id, name)
);

-- The same person's other profiles, kept apart on purpose by Discogs. An alias without a credit is not in artists.
create table discogs_aliases (
  artist_id integer not null references artists,
  alias_id  integer not null,
  name      text not null,
  primary key (artist_id, alias_id)
);

-- Flagged by db/duplicates.sql, never merged automatically. a_id < b_id.
create table possible_duplicates (
  a_id   integer not null references artists,
  b_id   integer not null references artists,
  reason text not null,
  primary key (a_id, b_id),
  check (a_id < b_id)
);

-- Current and past members. A member without a credit in the atlas is not in artists.
create table members (
  band_id   integer not null references artists,
  member_id integer not null,
  name      text not null,
  primary key (band_id, member_id)
);

-- Studios too: on Discogs they are labels with the same kind of ID.
create table labels (
  id   integer primary key,
  name text not null
);

create table releases (
  id        integer primary key,
  master_id integer,          -- shared by every version of one album
  title     text not null,
  year      smallint,
  released  text,             -- as on Discogs, may be partial: "2005-07-00"
  country   text,
  formats   text[] not null,
  genres    text[] not null default '{}',  -- broad, such as Rock
  styles    text[] not null default '{}',  -- narrower, such as Indie Pop
  songs     jsonb not null default '[]'    -- [position, title] in order. A heading such as "Side A" has no position
);
create index on releases (master_id);

create table release_labels (
  release_id     integer not null references releases,
  label_id       integer not null references labels,
  catalog_number text not null,
  primary key (release_id, label_id, catalog_number)
);

-- Where a release was recorded. Only about one in fifteen says so.
create table release_studios (
  release_id integer not null references releases,
  studio_id  integer not null references labels,
  primary key (release_id, studio_id)
);
create index on release_studios (studio_id);

-- The whole map, worked out by src/load-map.ts after each load. Kept until then, so the site always has one.
create table if not exists public.whole_map (
  one boolean primary key default true check (one),
  doc json not null
);

-- Songs that several acts recorded, worked out by src/load-songs.ts after each load. Kept until then, like the whole map.
create table if not exists public.songs (
  id        text primary key,      -- the title in plain letters and the writer's Discogs ID: "bengawansolo-2113287"
  title     text not null,
  writers   jsonb not null,        -- [{id, name}]
  either    boolean not null,      -- records disagree about the writer
  act_count integer not null,
  named     integer not null,      -- acts with a record that names the writer
  acts      json not null          -- everybody who recorded it, with their records. See SongAct in src/songs.ts
);
-- Which song a line of a release's list is, counted from 0.
create table if not exists public.song_places (
  release_id integer not null,
  line       integer not null,
  song_id    text not null,
  primary key (release_id, line)
);

-- What each month brought, worked out by src/load-news.ts after each load. Every month stays, because a load only has the two latest.
create table if not exists public.news (
  month text primary key,  -- the dump it came with, such as 2027-01
  doc   json not null      -- See News in src/news.ts
);

create table source (month text not null);  -- the dump in use, such as 2026-12

create table credits (
  id          integer generated always as identity primary key,
  release_id  integer not null references releases,
  artist_id   integer references artists,  -- null when Discogs has only a name
  credited_as text not null,               -- the name printed on this release
  kind        text not null check (kind in ('main', 'track', 'credit')),
  role        text,                        -- null for main and track artists, or when unknown
  role_detail text,
  tracks      text,                        -- null means the whole release
  source      text not null default 'discogs' check (source in ('discogs', 'manual')),
  verified    boolean not null default true
);
create index on credits (release_id);
create index on credits (artist_id);

-- Who is on what, for the route finder: aliases merged, placeholders left out.
create view links as
select coalesce(al.artist_id, c.artist_id) as artist_id, c.release_id, bool_or(c.verified) as verified
from credits c
join artists a on a.id = c.artist_id and a.flag is distinct from 'placeholder'
left join artist_aliases al on al.alias_id = c.artist_id
group by 1, 2;

-- Versions of one album share an album_id: the ID of the version with the most credits.
create view albums as
select r.id as release_id,
       first_value(r.id) over (partition by coalesce(r.master_id, -r.id)
         order by (select count(*) from credits c where c.release_id = r.id) desc, r.id) as album_id,
       exists (select from credits c join artists a on a.id = c.artist_id
               where c.release_id = r.id and c.kind = 'main' and a.flag = 'placeholder') as compilation
from releases r;
