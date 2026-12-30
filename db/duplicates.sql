-- Flags pairs of profiles that may be one person. It only flags: merge a real one in db/manual.sql, or better, on Discogs.
-- A name alone proves little: Discogs already numbers many people who share one, such as "Eko (34)".
-- So a pair also needs evidence: a record, a colleague or a small label in common, or a listed spelling that looks alike.
create temp table shown on commit drop as select distinct artist_id as id from links;

-- full: two words of two letters or more. "David" or "A. Lesmana" is too common to prove anything.
create temp table spellings on commit drop as
select distinct id, variation, regexp_replace(lower(normalize(name, NFKD)), '[^a-z0-9]', '', 'g') as name,
       (select count(*) from regexp_matches(name, '\w{2,}', 'g')) >= 2 as is_full
from (
  select id, false as variation, display_name as name from artists where id in (select id from shown)
  union all
  select coalesce(al.artist_id, v.artist_id), true, v.name from name_variations v left join artist_aliases al on al.alias_id = v.artist_id
) x where id in (select id from shown);
delete from spellings where name = '';
create index on spellings (name);
analyze spellings;
-- On its own, so the database uses its index: otherwise this takes minutes with the whole scene.
create temp table full_names on commit drop as select id, name from spellings where is_full and not variation;
create index on full_names using gin (name gin_trgm_ops);
analyze full_names;

-- Known relations are not duplicates: Discogs aliases, and a band and its member.
create temp table related on commit drop as
select coalesce(x.artist_id, r.a) as a, coalesce(y.artist_id, r.b) as b
from (select artist_id as a, alias_id as b from discogs_aliases union all select band_id, member_id from members) r
left join artist_aliases x on x.alias_id = r.a left join artist_aliases y on y.alias_id = r.b
union all select a, b from not_duplicates;

-- The trigram index finds spellings that look alike, then levenshtein counts the letters that differ.
set local pg_trgm.similarity_threshold = 0.3;
create temp table pairs on commit drop as
select distinct on (1, 2) least(p.a, p.b) as a, greatest(p.a, p.b) as b, reason
from (
  select x.id as a, y.id as b, 1 as rank, 'same name' as reason from spellings x join spellings y on x.name = y.name and x.id < y.id where not x.variation and not y.variation
  union all
  select x.id, y.id, 2, 'one is a listed spelling of the other' from spellings x join spellings y on x.name = y.name and x.id <> y.id where x.is_full and not x.variation and y.variation
  union all
  select x.id, y.id, 3, 'similar spelling' from full_names x join full_names y on x.name % y.name and x.id < y.id and abs(length(x.name) - length(y.name)) <= 4
  where greatest(length(x.name), length(y.name)) <= 255
    and levenshtein(x.name, y.name) <= 0.19 * greatest(length(x.name), length(y.name))
) p
where not exists (select from related r where (r.a, r.b) in ((p.a, p.b), (p.b, p.a)))
order by 1, 2, rank;

create temp table on_album on commit drop as select distinct l.artist_id as id, al.album_id from links l join albums al using (release_id);
create index on on_album (id);
create index on on_album (album_id);
-- Someone on more than 40 albums has worked with everybody, and a label with 100 artists or more has room for two of the same name.
create temp table busy on commit drop as select id from on_album group by id having count(*) > 40;
create temp table on_label on commit drop as
select distinct l.artist_id as id, rl.label_id from links l join release_labels rl using (release_id) join labels b on b.id = rl.label_id where b.name not like 'Not On Label%';
delete from on_label where label_id in (select label_id from on_label group by label_id having count(*) >= 100);
create index on on_label (id);
-- "Volume 2" and "Volume 3" are a series. Checked here, because as a condition above it would replace the index.
delete from pairs p using artists x, artists y where x.id = p.a and y.id = p.b and p.reason = 'similar spelling'
  and regexp_replace(x.display_name, '\D', '', 'g') <> regexp_replace(y.display_name, '\D', '', 'g');
analyze pairs;
analyze on_album;
analyze on_label;
analyze busy;

insert into possible_duplicates
select a, b, reason || evidence from (
  select p.*, case
    when exists (select from on_album x join on_album y using (album_id) where x.id = p.a and y.id = p.b) then ', on the same record'
    when exists (select from on_album x join on_album m on m.album_id = x.album_id join on_album n on n.id = m.id join on_album y on y.album_id = n.album_id
                 where x.id = p.a and y.id = p.b and m.id not in (p.a, p.b) and m.id not in (select id from busy)) then ', and both worked with the same person'
    when exists (select from on_label x join on_label y using (label_id) where x.id = p.a and y.id = p.b) then ', on the same small label'
    when reason like '%listed spelling%' and similarity((select display_name from artists where id = p.a), (select display_name from artists where id = p.b)) >= 0.4 then ''
  end as evidence from pairs p) e
where evidence is not null;
