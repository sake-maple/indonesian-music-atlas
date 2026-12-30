-- Runs inside the load's transaction, so a failed check undoes the whole load.
do $$ begin
  assert (select count(*) from releases) = (select count(*) from raw), 'release count differs from the file';
  assert (select count(*) from credits where source = 'discogs') = (select count(*) from people), 'credit count differs from the file';
  assert not exists (select from artist_aliases x join artist_aliases y on x.artist_id = y.alias_id), 'an alias points at another alias';
  assert not exists (select from links l join artists a on a.id = l.artist_id where a.flag = 'placeholder'), 'a placeholder is in links';
  assert not exists (select from links l join artist_aliases x on x.alias_id = l.artist_id), 'an alias is in links';
  assert (select count(*) from source) = 1, 'data/source.json should hold one month';
  assert exists (select from artists where is_band), 'no band members found';
  assert exists (select from releases where genres <> '{}') and exists (select from releases where styles <> '{}'), 'no genres or styles found';
  assert exists (select from name_variations) and exists (select from discogs_aliases), 'no name variations or aliases found';
  assert exists (select from visible_releases) and (select count(*) from visible_releases) < (select count(*) from releases), 'hiding foreign releases did not work';
end $$;
do $$ declare gone text; begin
  select string_agg(distinct id::text, ', ') into gone
  from (select id from flags union all select alias_id from merges union all select artist_id from merges) x where id not in (select id from artists);
  if gone is not null then raise warning 'Skipped fixes in db/manual.sql for IDs no longer in the data: %', gone; end if;
end $$;
select (select count(*) from releases) as releases, (select count(*) from visible_releases) as visible,
       (select count(*) from artists) as artists, (select count(*) from credits) as credits,
       (select count(*) from credits where not verified) as unverified, (select count(*) from links) as links,
       (select count(*) from possible_duplicates) as possible_duplicates;
