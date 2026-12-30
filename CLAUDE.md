# Indonesian Music Atlas

A website that maps how Indonesian bands, records and people connect, built on Discogs data. It is a fun project and a portfolio piece. The goal is the whole Indonesian music scene. The first version covers Aksara Records and the full discographies of its Indonesian acts.

The GitHub repo is `sake-maple/indonesian-music-atlas`. The local folder is still named `aksara-import`.

A clickable prototype exists as a claude.ai artifact, with hand-collected credits: https://claude.ai/artifact/PbnAhWgXUTGu1RY7t6x4RA
`data/prototype.json` holds those credits. Some are unverified, so treat the Discogs dump as the source of truth.

## Commands

- `npm test`, `npm run typecheck`, `npm run bench`
- `npm run import -- 2027-01` updates `data/` from that month's dumps, `npm run db:report` shows what changed since the last commit
- `npm run compare`
- `npm run web` runs the site on port 5173. It needs the API running too
- `npm start` runs the API on port 3100, `npm run dev` restarts it on changes
- `npm run db:load` rebuilds the local `indonesian_music_atlas` database. Needs PostgreSQL 18's `psql` on the `PATH`

Node 22.18+ runs the TypeScript directly, so there is no build step. Use only erasable TypeScript syntax and `.ts` import paths.

## Status

- [x] Step 1: importer written and tested on made-up releases.
- [x] Run on the December 2026 dump: 65 releases kept, 61 of 69 prototype credits confirmed
- [x] Step 2: PostgreSQL tables, keyed on Discogs IDs. See `db/`
- [x] Step 3: monthly import, run by GitHub in `.github/workflows/import.yml`. **Not yet run on GitHub.** After an import it starts `publish.yml`, which loads the data into Neon
- [x] Step 4: Fastify API: search, artist and release details, route between two artists. See `src/api.ts`
- [x] Step 5a: Vue site in `web/`: map, Connect and Explore. The prototype's Stories tab is left out until there are real stories
- [x] Step 5b: online at https://indonesian-music-atlas.vercel.app since 30 December 2026. Vercel runs the site and API, Neon the database. See "Put it online" in the README
- [ ] Step 6: the whole Indonesian scene. Aksara was only the starting point, so don't centre new work on it. In this order, one branch each:
  - [x] 36 acts already in the atlas, now 383 visible releases
  - [x] 1. Automatic fixes: possible-duplicate flags, aliases, search by name variation, monthly import without review
  - [x] 2. Band members on the map and in Connect
  - [x] 3. New map and opening page: start from an act and grow by clicking. The opening acts are picked by decade, not by hand. Whole map stays, to show at a glance how big and connected the scene is
  - [x] 4. Eras: browse by decade, using the earliest year of any version. 78% of Indonesian releases have a year
  - [x] 5. Genres, styles and labels as more ways in. Discogs' "Not On Label" entries are left out, because they mean self-released
  - [ ] 6. Every act that looks Indonesian, about 10,200 with 22,900 albums. Starting rule: at least half of their releases came out in Indonesia, then Discogs profiles, then exceptions. Needs new data storage, since `data/releases.jsonl` would near GitHub's 100 MB file limit, and an indexed `db/duplicates.sql`
  - Later: cities, stories, listening links. Discogs lacks them, so they need work by hand

## Proposed approach

- PostgreSQL, with recursive queries for the route finder rather than a graph database, and `pg_trgm` for typo-tolerant name search.
- No Kafka, microservices or user accounts for now.
- Don't mix up the names. `artist_aliases` holds duplicate profiles merged by hand. `discogs_aliases` holds Discogs' own aliases, which stay separate. `name_variations` (ANV) are spellings on one profile, which already share an ID.
- In step 6, `country = Indonesia` alone misses foreign pressings. Collect the artists first, then make a second pass for their other releases.

## Decisions

- `main` is the live site. Make every change on a short-lived branch and merge it by pull request, never commit to `main` directly. Only the monthly import does. There is no `develop` branch. See "Make a change" in the README.
- Foreign albums that Aksara released locally are imported but hidden. Read `visible_releases` and `links`, not the raw tables.
- Acts in `data/follow.json` are followed to every label and country, which includes reissues such as the Demajors LPs. The list holds Aksara's Indonesian acts, plus 36 Indonesian acts that were already in the atlas as guests, on a track or in the credits (step 6, stage 1). Other credited people and guests are not followed. rumahsakit's 1997 debut is out of this version.
- Prototype credits that Discogs lacks are kept with `source = 'manual'` and `verified = false`.
- Possible duplicates are flagged, never merged automatically. The owner doesn't want to fix data by hand, so nothing may wait for a review. Fixes belong on Discogs first.
- Merging updates the site before the database, so new API code must also work on the old tables for a few minutes. See `to_jsonb` in `src/api.ts`.
- Each load rebuilds every table, so manual fixes belong in `db/manual.sql`, never in the database itself.

- The data comes from the monthly dumps, not the Discogs API: the API terms forbid showing data more than six hours old.
- Releases where Aksara only had another role, such as distributor, are included and labelled with it.
- Band members come from the artists dump. A member who is also credited on a record is a link on the map and in Connect, 53 of 359 in December 2026. The rest are only names on the band's page, because none of them joins two bands.
