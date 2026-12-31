-- Works out what the site would otherwise work out again for every visitor.
-- Runs after db/manual.sql, because the merges and hidden artists there change both.

-- Two views become tables of the same name.
create table prepared as select * from links;
drop view links;
alter table prepared rename to links;
alter table links add primary key (artist_id, release_id);
create index on links (release_id);

create table prepared as select * from albums;
drop view albums;
alter table prepared rename to albums;
alter table albums add primary key (release_id);
create index on albums (album_id);

-- Who is or was in which band, when both are in links, with duplicate profiles merged.
create table memberships as
select distinct b.id as band_id, p.id as member_id from members m
left join artist_aliases x on x.alias_id = m.band_id left join artist_aliases y on y.alias_id = m.member_id,
lateral (select coalesce(x.artist_id, m.band_id) as id) b, lateral (select coalesce(y.artist_id, m.member_id) as id) p
where b.id <> p.id and b.id in (select artist_id from links) and p.id in (select artist_id from links);
alter table memberships add primary key (band_id, member_id);
create index on memberships (member_id);

-- Every name and spelling of everyone in links, for search.
create table names as
select distinct coalesce(al.artist_id, c.artist_id) as id, n.name
from credits c join artists a on a.id = c.artist_id left join artist_aliases al on al.alias_id = c.artist_id,
lateral (values (a.display_name), (c.credited_as)) n(name)
union
select coalesce(al.artist_id, v.artist_id), v.name from name_variations v left join artist_aliases al on al.alias_id = v.artist_id;
delete from names where id not in (select artist_id from links);
create index on names using gin (name gin_trgm_ops);
create index on releases using gin (title gin_trgm_ops); -- for search too
create index on release_labels (label_id);

analyze;
