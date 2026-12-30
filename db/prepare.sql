-- Turns two views into tables of the same name, so the site doesn't work them out again for every visitor.
-- Runs after db/manual.sql, because the merges and hidden artists there change both.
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

analyze;
