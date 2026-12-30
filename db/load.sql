create temp table raw (doc jsonb not null) on commit drop;
-- CSV mode with unused control characters as quote and delimiter reads each line untouched.
\copy raw from 'out/releases.jsonl' with (format csv, quote E'\x01', delimiter E'\x02')

do $$ begin
  if not exists (select from raw) then raise exception 'out/releases.jsonl is empty. Run the extract step first.'; end if;
end $$;

insert into releases
select (doc->>'id')::int, (doc->>'masterId')::int, doc->>'title', (doc->>'year')::smallint, doc->>'released', doc->>'country',
       array(select jsonb_array_elements_text(doc->'formats'))
from raw;

insert into labels
select distinct on (id) (l->>'labelId')::int as id, l->>'name'
from raw, jsonb_array_elements(doc->'labels') l order by id, l->>'name';

insert into release_labels
select distinct (doc->>'id')::int, (l->>'labelId')::int, l->>'catalogNumber'
from raw, jsonb_array_elements(doc->'labels') l;

create temp table people on commit drop as
select (doc->>'id')::int as release_id, 1 as part, 'main' as kind, n, 0::bigint as m, a, null as tracks
from raw, jsonb_array_elements(doc->'artists') with ordinality x(a, n)
union all
select (doc->>'id')::int, 2, 'track', n, m, a, coalesce(nullif(t->>'position', ''), t->>'title')
from raw, jsonb_array_elements(doc->'tracks') with ordinality x(t, n), jsonb_array_elements(t->'artists') with ordinality y(a, m)
union all
select (doc->>'id')::int, 3, 'credit', n, 0, a, a->>'tracks'
from raw, jsonb_array_elements(doc->'credits') with ordinality x(a, n);

insert into artists (id, name)
select distinct on (id) (a->>'artistId')::int as id, a->>'name'
from people where (a->>'artistId')::int > 0 order by id, a->>'name';

-- Discogs uses ID 0 for a name without a profile.
insert into credits (release_id, artist_id, credited_as, kind, role, role_detail, tracks)
select release_id, nullif((a->>'artistId')::int, 0), coalesce(a->>'creditedAs', regexp_replace(a->>'name', '\s\(\d+\)$', '')), kind, a->>'role', a->>'roleDetail', tracks
from people order by release_id, part, n, m;
