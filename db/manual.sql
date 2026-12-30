-- Hand-made fixes, applied after every load. A fix for an ID that is no longer in the data is skipped, with a warning.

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

-- The same person on two Discogs profiles by mistake. Profiles that Discogs lists as aliases don't belong here.
create temp table merges (alias_id int, artist_id int) on commit drop;
insert into merges values
  (3838863, 2099657),  -- Adi Permana -> Adhy Permana
  (3908483, 3867211),  -- Aghi Narotama -> Aghi Narottama
  (9561139, 3867211),  -- Aghi Narrotama -> Aghi Narottama
  (3838855, 4304919),  -- Gusti Pramudya -> Bemby Gusti
  (11133554, 4304919), -- Bembi Gusti -> Bemby Gusti
  (3170664, 2099665),  -- Ario Hendrawan -> Ario Hendarwan
  (2099649, 2113332),  -- Apri Mela Prawidiyanti -> Aprimela Prawidiyanti
  (5509693, 2099659),  -- Rio Farabi -> Yusmario Farabi
  (2099651, 6840745),  -- Oom Leo -> Oomleo
  (5509694, 2113329),  -- Indra Dauna -> Indra Artie Dauna
  (13467100, 2656121), -- Keke Tumbuan -> Hanneke Tumbuan
  (11133536, 2113340), -- Johan Darnaris -> Johan Damaris
  (5524874, 4249281),  -- Anton Gendhel -> Anton Gendel
  (13467103, 13263189), -- Rully Pratama -> Rully Pratama Putra
  (11133620, 8280235), -- Sisilia Cellist Virgana -> Sisilia Virgana
  (17986650, 2099656), -- Indra Amang -> Indra Ameng
  (7240225, 5331952),  -- Andi Jonathan Palempung -> Jonathan Palempung
  (15944652, 11348228), -- Tonny Dwi Setiaji -> Tony Setiaji
  (12551525, 5332856), -- Dzulki Sunarya -> Zulki Sunarya
  (12963249, 4350042), -- Dories Kalmas -> Dorie Kalmas
  (6866417, 6185551), -- Iwan Madjid -> Iwan Majid
  (7457031, 6312524), -- Sammy Paltam -> Sammy Paitam
  (9070450, 6315030), -- Boy Delihaye -> Boy Dlihaye
  (9070453, 6315029), -- Dannies Item -> Dannes Item
  (4595344, 3670055), -- Mus Mujiono -> Mus Mudjiono
  (17207131, 5418325), -- Wiwik Lismani -> Wiwiek Lismani
  (16660601, 7462139), -- Victor Pattiruhu -> Victor Pattihuru
  (3810030, 2099663), -- Mian Meuthia -> Mian Meutia
  (3018876, 470727), -- Kho Hok Lai -> Khoe Hok Laij
  (8245619, 6893201), -- W.R. Soepratman -> W. R. Supratman
  (6879168, 6363207), -- Randslam -> Rand Slam
  (7800010, 4930049), -- Symphony (two profiles)
  (9070447, 7868834), -- Mrs. Herawati -> Herawati
  (7006482, 3609748), -- Harmoni Adi -> Adhie Harmonie
  (11611616, 3609748), -- Harmoniadi -> Adhie Harmonie
  (1968487, 7545604), -- Azfansadra Karim -> Adra Karim
  (3867205, 7545604); -- Azfansadra K -> Adra Karim

insert into artist_aliases
select m.* from merges m join artists a on a.id = m.alias_id join artists b on b.id = m.artist_id;

-- Different people with similar names. Add a pair, such as (1, 2), to stop flagging it.
create temp table not_duplicates (a int, b int) on commit drop;

-- Discogs credits this name without linking the profile.
update credits set artist_id = 4490527 where artist_id is null and credited_as = 'Hanindito Sidharta' and exists (select from artists where id = 4490527);

-- From the prototype. Not on Discogs, so unverified and with no known role.
insert into credits (release_id, artist_id, credited_as, kind, source, verified)
select v.* from (values
  (5227378, 2099658, 'Fay Ismail', 'credit', 'manual', false),          -- JKT: SKRG
  (5227378, 2099657, 'Adhy Permana', 'credit', 'manual', false),
  (5227378, 2099656, 'Indra Ameng', 'credit', 'manual', false),
  (5227378, 1856951, 'David Tarigan', 'credit', 'manual', false),
  (5227378, 4490527, 'Hanindito Sidharta', 'credit', 'manual', false),
  (5227378, 6933732, 'Leonardo Ringo', 'credit', 'manual', false)
) v(release_id, artist_id) join releases r on r.id = v.release_id join artists a on a.id = v.artist_id;
