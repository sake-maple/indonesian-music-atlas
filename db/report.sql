-- Run after a load: compares the new data with the last commit, as Markdown.
-- The heading "Needs a look" appears only when a person should check something.
create temp table old_raw (doc jsonb not null);
\copy old_raw from program 'git show HEAD:data/releases.jsonl' with (format csv, quote E'\x01', delimiter E'\x02')

create temp view canon as select a.id, coalesce(al.artist_id, a.id) as artist_id from artists a left join artist_aliases al on al.alias_id = a.id;

create temp table old_people as
select distinct (doc->>'id')::int as release_id, coalesce(c.artist_id, (p->>'artistId')::int) as artist_id, p->>'name' as name
from old_raw, lateral (
  select jsonb_array_elements((doc->'artists') || (doc->'credits')) as p
  union all select jsonb_array_elements(t->'artists') from jsonb_array_elements(doc->'tracks') t) x
left join canon c on c.id = (p->>'artistId')::int
where (p->>'artistId')::int > 0;

create temp view new_people as
select distinct c.release_id, k.artist_id, a.display_name as name, a.flag
from credits c join canon k on k.id = c.artist_id join artists a on a.id = k.artist_id where c.source = 'discogs';

create temp table lines (review boolean, line text);

insert into lines select false, format('New release: %s (%s)%s', r.title, coalesce(r.year::text, 'no year'), case when r.id in (select id from visible_releases) then '' else ', hidden as foreign' end)
from releases r where r.id not in (select (doc->>'id')::int from old_raw);

insert into lines select distinct true, format('New act: %s, on %s. To follow all their releases, add ID %s to data/follow.json. If they are foreign, add it to the foreign list in db/manual.sql.', a.display_name, r.title, a.id)
from credits c join artists a on a.id = c.artist_id and a.flag is null join releases r on r.id = c.release_id join canon k on k.id = a.id
where c.kind = 'main' and k.artist_id not in (select artist_id from old_people);

insert into lines select true, format('Release no longer in the data: %s (ID %s).', doc->>'title', doc->>'id')
from old_raw where (doc->>'id')::int not in (select id from releases);

insert into lines select distinct true, format('%s is no longer credited on %s.', o.name, r.title)
from old_people o join visible_releases r on r.id = o.release_id
where not exists (select from new_people n where n.release_id = o.release_id and n.artist_id = o.artist_id);

insert into lines select distinct true, format('%s and %s may be the same person. If so, add (%s, %s) to artist_aliases in db/manual.sql.', a.display_name, b.display_name, a.id, b.id)
from artists a join artists b on b.id <> a.id and similarity(a.display_name, b.display_name) >= 0.5
where a.id in (select artist_id from links) and b.id in (select artist_id from links)
  and a.id not in (select artist_id from old_people)
  and (b.id in (select artist_id from old_people) or a.id > b.id);

insert into lines select distinct true, format('Discogs now credits %s on %s. Remove the manual credit from db/manual.sql.', m.credited_as, r.title)
from credits m join canon k on k.id = m.artist_id join albums ma on ma.release_id = m.release_id join releases r on r.id = m.release_id
where m.source = 'manual' and exists (
  select from new_people n join albums na on na.release_id = n.release_id where n.artist_id = k.artist_id and na.album_id = ma.album_id);

insert into lines select false, format('%s new %s: %s%s', count(*), case count(*) when 1 then 'name' else 'names' end,
  array_to_string((array_agg(name order by name))[1:15], ', '), case when count(*) > 15 then ' and more' else '' end)
from (select distinct artist_id, name from new_people where artist_id in (select artist_id from links) and artist_id not in (select artist_id from old_people)) n having count(*) > 0;

select '# Discogs data for ' || month from source;
select E'\n## Needs a look\n' || string_agg('- ' || line, E'\n' order by line) from lines where review having count(*) > 0;
select E'\n## Changes\n' || string_agg('- ' || line, E'\n' order by line) from lines where not review having count(*) > 0;
select E'\nNothing notable changed.' where not exists (select from lines);
