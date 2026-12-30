-- Flags pairs of profiles that may be one person. It only flags: merge a real one in db/manual.sql, or better, on Discogs.
-- ponytail: compares every pair of names, fine for a few thousand people. Join on a trigram index before loading the whole scene.
create temp table shown on commit drop as select distinct artist_id as id from links;

-- full: two words of two letters or more. "David" or "A. Lesmana" is too common to prove anything.
create temp table names on commit drop as
select distinct id, variation, regexp_replace(lower(normalize(name, NFKD)), '[^a-z0-9]', '', 'g') as name,
       (select count(*) from regexp_matches(name, '\w{2,}', 'g')) >= 2 as is_full
from (
  select id, false as variation, display_name as name from artists where id in (select id from shown)
  union all
  select coalesce(al.artist_id, v.artist_id), true, v.name from name_variations v left join artist_aliases al on al.alias_id = v.artist_id
) x where id in (select id from shown);
delete from names where name = '';
create index on names (name);
analyze names;

-- Known relations are not duplicates: Discogs aliases, and a band and its member.
create temp table related on commit drop as
select coalesce(x.artist_id, r.a) as a, coalesce(y.artist_id, r.b) as b
from (select artist_id as a, alias_id as b from discogs_aliases union all select band_id, member_id from members) r
left join artist_aliases x on x.alias_id = r.a left join artist_aliases y on y.alias_id = r.b
union all select a, b from not_duplicates;

insert into possible_duplicates
select distinct on (1, 2) least(p.a, p.b), greatest(p.a, p.b), reason
from (
  select x.id as a, y.id as b, 1 as rank, 'same name' as reason from names x join names y on x.name = y.name and x.id < y.id where not x.variation and not y.variation
  union all
  select x.id, y.id, 2, 'one is a listed spelling of the other' from names x join names y on x.name = y.name and x.id <> y.id where x.is_full and not x.variation and y.variation
  union all
  select x.id, y.id, 3, 'similar spelling' from names x join names y on x.id < y.id and abs(length(x.name) - length(y.name)) <= 4
  where x.is_full and y.is_full and not x.variation and not y.variation and greatest(length(x.name), length(y.name)) <= 255
    and levenshtein(x.name, y.name) <= 0.19 * greatest(length(x.name), length(y.name))
) p
where not exists (select from related r where (r.a, r.b) in ((p.a, p.b), (p.b, p.a)))
order by 1, 2, rank;
