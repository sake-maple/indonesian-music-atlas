-- Run once in Neon's SQL editor, before the first load, as the user that GitHub loads the data with.
-- Replace the password first. Never save the real one in this file.
create role atlas_reader with login password 'REPLACE_ME';
alter role atlas_reader set statement_timeout = '5s';
alter role atlas_reader set default_transaction_read_only = on;
-- Each load rebuilds the tables, so this grants access to future ones too.
grant select on all tables in schema public to atlas_reader;
alter default privileges in schema public grant select on tables to atlas_reader;
