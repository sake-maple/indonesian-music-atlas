-- Every load rebuilds these tables from data/ and db/manual.sql.
-- Edits made directly in the database are lost: put them in db/manual.sql.
create extension if not exists pg_trgm;
create extension if not exists fuzzystrmatch;  -- levenshtein, for possible duplicates

-- links and albums are views here, and tables after db/prepare.sql.
do $$ declare old record; begin
  for old in select relname, relkind from pg_class where relnamespace = 'public'::regnamespace and relname in ('albums', 'links') loop
    execute format('drop %s %I', case old.relkind when 'v' then 'view' else 'table' end, old.relname);
  end loop;
end $$;
drop view if exists visible_releases;
drop table if exists source, possible_duplicates, name_variations, discogs_aliases, members, release_companies, credits, artist_aliases, release_labels, releases, labels, artists;

create table artists (
  id   integer primary key check (id > 0),  -- Discogs ID
  name text not null,                       -- Discogs profile name, including any "(8)"
  display_name text not null generated always as (regexp_replace(name, '\s\(\d+\)$', '')) stored,
  -- foreign: releases by only these artists are hidden. placeholder: not a real artist, such as "Various".
  flag text check (flag in ('foreign', 'placeholder')),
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
  styles    text[] not null default '{}'   -- narrower, such as Indie Pop
);
create index on releases (master_id);

create table release_labels (
  release_id     integer not null references releases,
  label_id       integer not null references labels,
  catalog_number text not null,
  primary key (release_id, label_id, catalog_number)
);

-- Aksara's other roles, such as "Distributed By" on another label's release.
create table release_companies (
  release_id integer not null references releases,
  label_id   integer not null references labels,
  role       text not null,
  primary key (release_id, label_id, role)
);

-- The whole map, worked out by src/load-map.ts after each load. Kept until then, so the site always has one.
create table if not exists whole_map (
  one boolean primary key default true check (one),
  doc json not null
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

-- Hides releases whose main artists are all foreign.
create view visible_releases as
select r.* from releases r
where not exists (select from credits c join artists a on a.id = c.artist_id
                  where c.release_id = r.id and c.kind = 'main' and a.flag = 'foreign')
   or exists (select from credits c join artists a on a.id = c.artist_id
              where c.release_id = r.id and c.kind = 'main' and a.flag is distinct from 'foreign');

-- Who is on what, for the route finder: aliases merged, placeholders and hidden releases left out.
create view links as
select coalesce(al.artist_id, c.artist_id) as artist_id, c.release_id, bool_or(c.verified) as verified
from credits c
join visible_releases r on r.id = c.release_id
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
from visible_releases r;
