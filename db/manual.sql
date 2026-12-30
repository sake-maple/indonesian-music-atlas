-- Hand-made fixes, applied after every load. An ID that is no longer in the data stops the load.

create temp table flags (id int, flag text, name text) on commit drop;
insert into flags values
  (194, 'placeholder', 'Various'),
  (118760, 'placeholder', 'No Artist'),
  (1600, 'foreign', 'Basement Jaxx'),
  (3840, 'foreign', 'Radiohead'),
  (4854, 'foreign', 'Thom Yorke'),
  (71725, 'foreign', 'Interpol'),
  (72683, 'foreign', 'Dolores O''Riordan'),
  (141549, 'foreign', 'M.I.A.'),
  (164105, 'foreign', 'Club 8'),
  (172602, 'foreign', 'The Whitest Boy Alive'),
  (391170, 'foreign', 'Arctic Monkeys'),
  (447023, 'foreign', 'Bonde Do Role'),
  (652776, 'foreign', 'Pelle Carlberg');
update artists a set flag = f.flag from flags f where f.id = a.id;

-- The same person on two Discogs profiles.
insert into artist_aliases (alias_id, artist_id) values
  (3838863, 2099657),  -- Adi Permana -> Adhy Permana
  (3908483, 3867211),  -- Aghi Narotama -> Aghi Narottama
  (9561139, 3867211),  -- Aghi Narrotama -> Aghi Narottama
  (3838855, 4304919),  -- Gusti Pramudya -> Bemby Gusti
  (11133554, 4304919), -- Bembi Gusti -> Bemby Gusti
  (3170664, 2099665),  -- Ario Hendrawan -> Ario Hendarwan
  (2099649, 2113332);  -- Apri Mela Prawidiyanti -> Aprimela Prawidiyanti

-- Discogs credits this name without linking the profile.
update credits set artist_id = 4490527 where artist_id is null and credited_as = 'Hanindito Sidharta';

-- From the prototype. Not on Discogs, so unverified and with no known role.
insert into credits (release_id, artist_id, credited_as, kind, source, verified) values
  (5227378, 2099658, 'Fay Ismail', 'credit', 'manual', false),          -- JKT: SKRG
  (5227378, 2099657, 'Adhy Permana', 'credit', 'manual', false),
  (5227378, 2099656, 'Indra Ameng', 'credit', 'manual', false),
  (5227378, 1856951, 'David Tarigan', 'credit', 'manual', false),
  (5227378, 4490527, 'Hanindito Sidharta', 'credit', 'manual', false),
  (5227378, 6933732, 'Leonardo Ringo', 'credit', 'manual', false),
  (10257952, 6867973, 'Jimi Multhazam', 'credit', 'manual', false),     -- v2.05
  (10257952, 5870109, 'Bin Harlan Boer', 'credit', 'manual', false);
