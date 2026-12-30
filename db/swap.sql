-- The last step of a load: the new tables take the place of the old ones, so visitors only wait for this moment.
-- The live site reads as atlas_reader, whose access from db/reader.sql covers only tables made in public.
do $$ begin
  if exists (select from pg_roles where rolname = 'atlas_reader') then grant select on all tables in schema next to atlas_reader; end if;
end $$;

-- Taking a table while a visitor reads it means waiting, and everybody after it waits too. So give up quickly, let them through and try again.
set local lock_timeout = '500ms';
do $$ declare old text; begin
  select string_agg(format('public.%I', o.relname), ', ') into old
  from pg_class o join pg_class n using (relname) where o.relnamespace = 'public'::regnamespace and n.relnamespace = 'next'::regnamespace and n.relkind = 'r' and o.relkind = 'r';
  if old is null then return; end if; -- the first load
  for tries in 1..60 loop
    begin
      execute 'lock table ' || old || ' in access exclusive mode';
      execute 'drop table ' || old;
      return;
    exception when lock_not_available or deadlock_detected then perform pg_sleep(0.5);
    end;
  end loop;
  raise exception 'The site was too busy to swap the tables. The old data stays. Run the load again.';
end $$;
do $$ declare t text; begin
  for t in select relname from pg_class where relnamespace = 'next'::regnamespace and relkind = 'r' loop execute format('alter table next.%I set schema public', t); end loop;
end $$;
drop schema next; -- fails if something was left behind
