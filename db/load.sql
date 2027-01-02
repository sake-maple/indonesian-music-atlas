create temp table raw (doc jsonb not null) on commit drop;
-- CSV mode with unused control characters as quote and delimiter reads each line untouched.
\copy raw from 'data/releases.jsonl' with (format csv, quote E'\x01', delimiter E'\x02')
create temp table raw_artists (doc jsonb not null) on commit drop;
\copy raw_artists from 'data/artists.jsonl' with (format csv, quote E'\x01', delimiter E'\x02')
create temp table raw_source (doc jsonb not null) on commit drop;
\copy raw_source from 'data/source.json' with (format csv, quote E'\x01', delimiter E'\x02')

do $$ begin
  if not exists (select from raw) then raise exception 'data/releases.jsonl is empty. Run the import first.'; end if;
end $$;

insert into releases
select (doc->>'id')::int, (doc->>'masterId')::int, doc->>'title', (doc->>'year')::smallint, doc->>'released', doc->>'country',
       array(select jsonb_array_elements_text(doc->'formats')), array(select jsonb_array_elements_text(doc->'genres')), array(select jsonb_array_elements_text(doc->'styles')),
       (select coalesce(jsonb_agg(jsonb_build_array(t->>'position', t->>'title') order by n), '[]') from jsonb_array_elements(doc->'tracks') with ordinality x(t, n))
from raw;

insert into source select doc->>'month' from raw_source;

-- A label that is only a name on Discogs has no ID, so it gets a negative one made from the name.
create temp table raw_labels on commit drop as
select (doc->>'id')::int as release_id, l->>'name' as name, l->>'catalogNumber' as catalog_number,
       coalesce(nullif((l->>'labelId')::int, 0), (-1 - (hashtext(l->>'name')::bigint & 2147483647))::int) as label_id
from raw, jsonb_array_elements(doc->'labels') l;

insert into labels
select distinct on (label_id) label_id, name from raw_labels order by label_id, name;

insert into release_labels select distinct release_id, label_id, catalog_number from raw_labels;

-- A studio that is only a name has no ID, and would be alone on its page. Data from before February 2027 may have no companies.
create temp table raw_studios on commit drop as
select distinct (doc->>'id')::int as release_id, (c->>'labelId')::int as studio_id, c->>'name' as name
from raw, jsonb_array_elements(doc->'companies') c where c->>'role' = 'Recorded At' and (c->>'labelId')::int > 0;

-- Releases can spell a studio differently, such as "K studio", so the most common spelling counts.
insert into labels select studio_id, mode() within group (order by name) from raw_studios group by 1 on conflict do nothing;

insert into release_studios select distinct release_id, studio_id from raw_studios;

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

-- Releases can carry an old copy of a name. The profile has the current one (PAN on Discogs).
update artists a set name = doc->>'name', is_band = jsonb_array_length(doc->'members') > 0, in_band = jsonb_array_length(doc->'groups') > 0
from raw_artists where (doc->>'id')::int = a.id;

-- Profiles that stand for nobody in particular would connect acts that never met. Real acts with such a name have
-- a number: "Anonymous (3)". Keep in step with src/who.ts.
update artists set flag = 'placeholder' where name ~* '^(various|unknown artist|no artist|traditional|anonymous)$';

insert into members
select distinct on (a.id, (m->>'id')::int) a.id, (m->>'id')::int, m->>'name'
from raw_artists join artists a on a.id = (doc->>'id')::int, jsonb_array_elements(doc->'members') m order by 1, 2;

insert into name_variations
select distinct (doc->>'id')::int, v from raw_artists join artists a on a.id = (doc->>'id')::int, jsonb_array_elements_text(doc->'variations') v;

insert into discogs_aliases
select distinct on (a.id, (x->>'id')::int) a.id, (x->>'id')::int, x->>'name'
from raw_artists join artists a on a.id = (doc->>'id')::int, jsonb_array_elements(doc->'aliases') x order by 1, 2;
