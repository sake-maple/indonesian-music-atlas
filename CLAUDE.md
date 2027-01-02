# Indonesian Music Atlas

A website that maps how Indonesian bands, records and people connect, built on Discogs data. It is a fun project and a portfolio piece. It covers the whole Indonesian music scene, not one label.

The GitHub repo is `sake-maple/indonesian-music-atlas`. The local folder is still named `aksara-import`.

A clickable prototype exists as a claude.ai artifact, with hand-collected credits: https://claude.ai/artifact/PbnAhWgXUTGu1RY7t6x4RA
`data/prototype.json` holds those credits. Some are unverified, so treat the Discogs dump as the source of truth.

## Commands

- `npm run update` is the monthly update: import, check, and put online. Only the owner runs it
- `npm test`, `npm run typecheck`, `npm run bench`
- `npm run test:browser` tests the site in Chrome, on `test/data/`
- `npm run lint` checks for mistakes (Oxlint, `.oxlintrc.json`) and code style (Prettier), `npm run format` fixes what it can. Pull requests fail without it. Not ESLint, because its TypeScript part doesn't work with TypeScript 7 yet
- `npm run import -- 2027-01` updates `data/` from that month's dumps, `npm run db:report` shows what changed since last month's data
- `npm run compare`
- `npm run web` runs the site on port 5173. It needs the API running too
- `npm start` runs the API on port 3100, `npm run dev` restarts it on changes
- `npm run db:load` rebuilds the local `indonesian_music_atlas` database. Needs PostgreSQL 18's `psql` on the `PATH`

Node 22.18+ runs the TypeScript directly, so there is no build step. Use only erasable TypeScript syntax and `.ts` import paths.

## Status

- [x] Step 1: importer written and tested on made-up releases.
- [x] Run on the December 2026 dump: 65 releases kept, 61 of 69 prototype credits confirmed
- [x] Step 2: PostgreSQL tables, keyed on Discogs IDs. See `db/`
- [x] Step 3: monthly import. The owner runs `npm run update` (`update.sh`) once a month, because Discogs refuses downloads from GitHub's servers (HTTP 403). Don't disguise the import to get around that. The script saves the data as a GitHub release and starts `publish.yml`, which loads it into Neon
- [x] Step 4: Fastify API: search, artist and release details, route between two artists. `src/api.ts` has the addresses, `src/queries.ts` the SQL and `src/route.ts` the route search
- [x] Step 5a: Vue site in `web/`: map, Connect and Explore. The prototype's Stories tab is left out until there are real stories
- [x] Step 5b: online at https://indonesian-music-atlas.vercel.app since 30 December 2026. Vercel runs the site and API, Neon the database. See "Put it online" in `docs/running.md`
- [x] Step 6: the whole Indonesian scene. Aksara was only the starting point, so don't centre new work on it. In this order, one branch each:
  - [x] 36 acts already in the atlas, now 383 visible releases
  - [x] 1. Automatic fixes: possible-duplicate flags, aliases, search by name variation, monthly import without review
  - [x] 2. Band members on the map and in Connect
  - [x] 3. New map and opening page: start from an act and grow by clicking. The opening acts are picked by decade, not by hand. Whole map stays, to show at a glance how big and connected the scene is
  - [x] 4. Eras: browse by decade, using the earliest year of any version. 78% of Indonesian releases have a year
  - [x] 5. Genres, styles and labels as more ways in. Discogs' "Not On Label" entries are left out, because they mean self-released
  - [x] 6. The whole scene, live since 30 December 2026: 12,470 acts chosen, 37,167 releases and 30,052 albums in December 2026. One branch each:
    - [x] 6.1 The site loads only the part it shows. Connect's dropdowns became search boxes
    - [x] 6.2 New whole map: one dot per act, lines for shared records and people. `src/load-map.ts` works out the positions after each load, in about 20 seconds at full size. Dots stay white: colours by decade would be confetti, and yellow means what you point at
    - [x] 6.3 Faster Connect: `db/prepare.sql` turns the `links` and `albums` views into tables, and `findRoute` in `src/route.ts` searches from both ends. Duplicate flags need evidence besides the name, which leaves about 1,580 pairs at full size
    - [x] 6.4 All the data, chosen by the rule below. It lives in a monthly GitHub release (`atlas-data.tar.gz`), not in Git. No more special import of Aksara's label, lists of acts to follow or foreign acts to hide. Placeholder names are flagged by rule.
    - [x] 6.5 Opening page: for each decade, the two acts on the most compilations. Counting records favoured net labels with hundreds of small releases
  - [x] Portfolio polish: an About page (`#/about`), the credit "Made by 「ＲＩＣＫ」", and a picture for shared links (`web/public/preview.jpg`, a drawing of the December 2026 map that isn't updated monthly)
  - [x] Listening links: Spotify and YouTube searches on each act and record (`listen` in `web/src/lib/credits.ts`). Searches need no upkeep, unlike links to exact albums
  - [x] Stories: `web/src/lib/stories.ts`, written by hand, checked against the credits. Its chart shows exactly what a story links to. The first story is also the chart on the opening page
  - [x] Redesign: Direction 1 "In order" (same red, maps with a reading order) plus the track-by-track table from Direction 2, from https://claude.ai/artifact/3zU9xDgqvzcdNkfRsnJVtU. One branch each:
    - [x] 1. Small screens: under 860 px the page scrolls, and one finger is for the page, two for the map. Credits above versions, page titles, focus, honest search errors
    - [x] 2. Later editions: the map always shows the year, at the free spot nearest the middle of the line
    - [x] 3. New header and opening page: search at the top of every page, one menu (at the bottom on phones, until Kaset's tabs), the story first, a key instead of an introduction
    - [x] 4. Decades, genres, styles and labels: lines between acts, read from the whole map (`NEAR` in `src/queries.ts`). They can come from any year, and the key says so. A phone gets the 30 biggest acts
    - [x] 5a. Maps in reading order: stories from old to new. Records and routes had maps too, until Kaset
    - [x] 5b. An act's map was two columns, its records from old to new, until Kaset. Rings were tried: they left 8 of Chrisye's 42 names out. The map no longer grows: opening something starts a clean map
    - [x] 5c. Songs on record pages, with who sings and who writes each one (`songs` in `web/src/lib/credits.ts`). The titles were already in the imported files, now in `releases.songs`. A credit whose song is unclear stays in the list of people only, such as "song 2" on a cassette with A1 and B1
  - [x] Rebrand to Direction 2, "Kaset", from the same artifact (`bold-*.html`): the site as a cassette's inlay card, in pink, indigo and orange. Chosen on 31 December 2026 to stand out in a portfolio, while there are hardly any visitors. Animations are wanted, and none of them run with reduced motion. One branch each:
    - [x] 1. Front end split into parts, with no visible change. See "Front end" below
    - [x] 2. The look on every page at once: colours, type, header tabs, records drawn as cassettes. One search box, `SearchBox.vue`, built on Reka UI's Combobox. A part's styles live in its own file, and `style.css` holds the colours and what parts share, in named sections. One declaration per line, a blank line between rules
    - [x] 3. Opening page, without a map: the first story as a chart (`chart` in `web/src/map/chart.ts`), one tape per person and a dot per credit, and decades as cassettes whose left reel is fuller with more records. The page scrolls at every size (`.full` in `style.css`)
    - [x] 4. Connect, without a map: tape that winds from one reel to the other (`RouteTape.vue`). The names and links read as one sentence (`hop` in `web/src/lib/credits.ts`), so there is no second list. Up to 7 steps run from left to right on a wide screen, and the rest run down
    - [x] 5. Record page, without a map: the unfolded card, and one tape with every edition and who came in with each (`EditionTape.vue`, `editions` in `web/src/lib/credits.ts`). The tape is drawn as it scrolls into view
    - [x] 6. Decades, genres, styles and labels, without a map: the 40 biggest acts as cassettes on a shelf, with arcs between linked acts (`ActShelf.vue`). `web/src/map/shelf.ts` picks the order that keeps the arcs short. Under 860 px the cassettes lie on their side
    - [x] 7. Whole map: a grid with letters and numbers, the 36 biggest acts in orange and in an index that says which square they are in (`BIG` and `square` in `web/src/map/whole.ts`). Act pages, without a map: every record as a cassette, by decade, in the colour of what the act did on it (`part` in `web/src/lib/credits.ts`). The old map showed 40 of Chrisye's 178 records. The whole map is the only map left
  - [x] After the reviews of 31 December 2026, one branch each:
    - [x] 1. API: refuse unknown parameters, keep the whole map in memory, plain error messages, basic security headers
    - [x] 2. Search: the biggest act with exactly that name or spelling first, then how well a name fits plus how many records it has (`SEARCH` in `src/queries.ts`). Rows show counts, years, whose record it is, and the other spelling that matched. One or two letters only find names that start with them
    - [x] 3. Loading and moving around: no page jump, a loading sign after 300 ms, `TroubleNote.vue` with Try again, own font files in `web/src/fonts/`, the introduction on phones. `state/place.ts` keeps the scroll position and the filter (`kept`) of every page in the browser's history
    - [x] 4. Stories: the opening page's card on every story (`StoryInlay.vue`), with who was in which band under the chart. Pages change only when their data is there (`opened` in `state/atlas.ts`). Every page but the whole map has the full width, and the small map is gone
    - [x] 5. Whole map: find any act by name, from its own page or by clicking a dot (`#/map/<id>`, `chosen` in `state/atlas.ts`), and see who it is linked to. Buttons and arrow keys move the map. It counts every record an act is on, like search and act pages, where it used to count only the act's own: 51 instead of 178 for Chrisye
    - [x] 6. Wording and small fixes: roles in plain words (`PLAIN` in `web/src/lib/credits.ts`) and readable on phones, a note where one person has two names on a record (`sameAs` in the API, `twins`), 320 px, contrast. `publish.yml` redeploys the site after a load, so no old answers stay in a cache
    - [x] 7. Browser tests with Playwright (`test/browser/`), on every pull request: search, Back with the filter, a route, every story, Try again, no sideways scrolling at 390 and 320 px. They use the computer's own Chrome, so there is no browser to download. After adding a story, run `node test/browser/story-data.ts`. What a page looks like and real Safari stay checks by hand
  - [x] After the follow-up reviews of 31 December 2026, one branch each:
    - [x] 1. Search and cache: a small act no longer beats a far better known one with that spelling ("Dewa 19" and Dewa). One spelling per address, one act or record in `/map?open=`, and a full security policy in `vercel.json`, which the browser tests use too
    - [x] 2. Map and wording: the 36 biggest acts keep their names when zooming in, and a dot that is large enough has its name on it. More roles are in plain words, and the map's search says that only acts are on it. Browser tests for the words of a route, later editions, a wrong address and clicking a dot. Stories count what somebody did under a Discogs alias and say so (`creditedAs`): the 1977 Guruh Gipsy credits Chrisye as Christian Rahadi
    - [x] 3. Faster Connect: who was in which band is a table, `memberships` in `db/prepare.sql`. A typical route takes about 65 ms instead of 510, and an act's or record's part of the map 15 instead of 70.
    - Left alone on purpose: routes through a designer, colours that take turns on the shelves, decade links on long act pages, and cassettes with one artist on each side in "Skip compilations"
  - [x] Page transitions (`web/src/state/turn.ts`), with the browser's own view transitions, so no library. The cassette, spine, story card or decade label you click on becomes the top of the new page, and Back returns it. A new kind of link with a picture goes in `picture()`. On Back nothing pops in again (`settle`). Older browsers and reduced motion change pages at once
  - [x] "How it was built" (`#/how-it-was-built`, `BuiltPage.vue`): the engineering stories, for people who may hire the owner. `RouteSearch.vue` plays back one real search, written down in `web/src/map/rounds.ts`. Its numbers are from December 2026 on purpose, and the page says so, so it needs no monthly update. Linked from the footer, About and under a route, not from the tabs, which are for music
  - [x] Song pages (`#/song/<title>-<writer's ID>`, `SongPage.vue`): one song and everyone who recorded it, 1,011 songs in December 2026. `src/songs.ts` matches titles and writers, and `src/load-songs.ts` saves them after each load. A filled dot means a record names the writer, an open dot only the same title: the owner chose to show both. Linked from records, search, the opening page and other songs by the same writer
  - [x] Real addresses (`/artist/1797393` instead of `/#/artist/1797393`) with a title and a cassette picture for every shared link. `src/pages.ts` answers every address that isn't a file or the API, `src/picture.ts` draws. Old `#` links are rewritten by `modern` in `web/src/state/address.ts`, and must keep working: they are on social media
  - [x] New this month (`/new`, `/new/2027-01`, `NewPage.vue`), with a strip on the opening page (`NewStrip.vue`). `src/news.ts` compares the data with the release before, `src/load-news.ts` saves each month in the `news` table after each load. That table is never rebuilt. Without an earlier release there is no news, and nothing links to the page. Noise and goregrind (`isLoud` in `src/news.ts`) only show under "Show all". On phones both strips are one short row
  - [x] On this day (`/on-this-day`, `/on-this-day/01-02`, `DayPage.vue`), with a strip on the opening page (`DayStrip.vue`), and "Surprise me" next to the search box (`state/surprise.ts`). The browser sends its own date and does the random pick, because Vercel keeps the API's answers. Neither needs a table of its own. `src/day.ts` picks the strip's records and leaves out noise and goregrind, which would fill it
  - [x] Studios (`/studio/<id>`, `release_studios`): "Recorded at" on record pages, and a page with everything recorded there, which is `GroupPage.vue`. Small on purpose: 6.5% of releases name a studio. Search finds them too. The import keeps only the `Recorded At` companies. The January 2027 data was filled in from December's dump, so records new in January have none until the next import
  - [x] Indonesian version, under `/id` (`/id/artist/1797393`), with a switch in the header. `web/src/lib/language.ts` splits the address, `english.ts` and `indonesian.ts` next to it hold the words of every page, and `stories.ts` has each story in both languages. A new word goes in both, and TypeScript complains if one is missing. A new story needs both too, with the same links. The API stays in English: the site translates roles and reasons itself
  - [x] Contact page (`/contact`, `ContactPage.vue`): `POST /contact` sends one email through Resend (`src/contact.ts`) and saves nothing. `RESEND_API_KEY` and `CONTACT_TO` are set in Vercel, never in the repo. Without them the form says that the message wasn't sent
  - [x] Statistics and monitoring: Vercel's Analytics, Speed Insights, traces and logs, all within the free plan. See "See how the site is doing" in `docs/running.md`. `src/observe.ts` wraps the two functions, `src/spans.ts` measures queries, `web/src/state/visits.ts` counts pages per kind (`kindOf` in `web/src/lib/pages.ts`). Start every new query with a comment: it is its name in the traces. Never put what visitors type in a span or a log line
  - Later: cities. Discogs lacks them, so they need work by hand

## Front end

`web/src/`, from the outside in. A part may import from the ones below it, never from the ones above:

- `App.vue`: the frame. Picks the page and moves the focus
- `layout/`: header and footer, on every page, and the whole map
- `pages/`: one file per page, shown in the panel
- `components/`: parts that pages share
- `state/`: `address.ts` reads the address and makes links, `atlas.ts` loads a page's data and holds it, `search.ts` is one search box, `place.ts` remembers where you were for Back, `turn.ts` moves from one page to the next
- `map/`: the drawing, without Vue
- `lib/`: the API's types, and turning credits into words

`npm run typecheck` also checks the `.vue` files, through `vue-tsc`. `vue-tsc` doesn't run on TypeScript 7 yet, so it gets version 6 under its own name, `typescript-for-vue`. **Keep `typescript` itself on 7:** Vercel compiles the API with it, and with 6 the live API failed to start, because imports of `.ts` files weren't rewritten.

## Proposed approach

- PostgreSQL, with a route finder in `src/route.ts` that searches from both ends rather than a graph database, and `pg_trgm` for typo-tolerant name search.
- No Kafka, microservices or user accounts for now.
- Don't mix up the names. `artist_aliases` holds duplicate profiles merged by hand. `discogs_aliases` holds Discogs' own aliases, which stay separate. `name_variations` (ANV) are spellings on one profile, which already share an ID.
- Who gets in (`src/who.ts`): an act whose Discogs profile says it is Indonesian is in, and one whose profile says foreign is out. If the profile doesn't say, it is in when at least half its releases came out in Indonesia. Tested: keeps all 55 followed acts and none of the 11 marked foreign. Careful with "English: ..." in a profile, which is a translation, not a nationality. A birthplace in Indonesia doesn't count when the profile also mentions another country: Henk Badings was born in Bandung, but is a Dutch composer. A compilation is in when at least half its known track artists are. Foreign acts only appear when they share a record with one that is in. Mistakes are fixed on Discogs, not in a list here.
- `country = Indonesia` alone misses foreign pressings, so an accepted act is followed to every country.

## Decisions

`docs/decisions.md` explains the biggest of these for people who read the repo. When one changes, change it there too.

- `main` is the live site. Make every change on a short-lived branch and merge it by pull request, never commit to `main` directly. There is no `develop` branch. See "Make a change" in `docs/running.md`.
- `data/` holds the imported files, which Git ignores. `test/data/` is a small part of the real data from before the whole scene, kept for the tests.
- Read `links`, not `credits`, for who is on what: it merges duplicate profiles and leaves out placeholders.
- Versions of an album are one disc, so a credit that only a later edition has carries that edition's year (`edition` on a map link). Connect avoids those credits unless there is no other way: a 2024 reissue's designer didn't work with the 1977 band.
- With "Skip compilations" on, someone whose credits on a record all name songs, singer or writer, connects through it only to people who share a song or are on the whole record. Two guests on different songs connect only through the record's main artist (guest, record, main artist, same record, guest), never through its designer, and no route visits a person twice. Don't mark such records as compilations instead: that would cut singers off from the orchestra behind them.
- Prototype credits that Discogs lacks are kept with `source = 'manual'` and `verified = false`.
- Possible duplicates are flagged, never merged automatically. The owner doesn't want to fix data by hand, so nothing may wait for a review. Fixes belong on Discogs first.
- Search engines are told about some 1,700 pages, not all 90,000 (`KNOWN` in `src/pages.ts`, `/sitemap.xml`). The rest say `noindex`, because a crawler going through all of them could keep Neon awake for longer than its free month. Shared links work for every page. Vercel keeps the API's answers for 30 days too, so a crawler that comes back costs nothing, and only the redeploy after a load clears them.
- Every link of the site goes through `local`, `link`, `tagLink` or `routeLink` (`web/src/state/address.ts`), or an Indonesian visitor lands on an English page. The site never picks a language by itself. Search engines only get `/id`, not the other Indonesian pages, for the same reason as above: about 1,700 more pages that wake Neon.
- A page's title for sharing (`src/pages.ts`) is the same as the one the page sets itself (`title` in `web/src/state/atlas.ts`). A browser test compares them. If the database is slow, the page goes out without its own title instead of waiting.
- The API answers only what the site asks for: unknown parameters and second spellings of an address, such as `/artists/01`, are refused before any query (`oneSpelling`), and errors go to the log, not to visitors. Keep it that way for new routes, because both hosts are free plans.
- Songs need a title and a writer, never a title alone. Song tables aren't swapped in with the rest: `load-songs.ts` replaces their rows after the load, like the whole map. `newerRows` in `src/api.ts` answers without them, or without the news, until the first load that makes them.
- Merging updates the site before the database, so new API code must also work on the old tables for a few minutes.
- A load builds the new tables in a schema of their own (`next`) and swaps them at the end (`db/swap.sql`). Before that, the live site failed for about 90 seconds during each load. Never drop or change a table in `public` earlier in the load.
- Each load rebuilds every table, so manual fixes belong in `db/manual.sql`, never in the database itself.

- The data comes from the monthly dumps, not the Discogs API: the API terms forbid showing data more than six hours old.
- Band members come from the artists dump. A member who is also credited on a record is a link on the map and in Connect, 53 of 359 in December 2026. The rest are only names on the band's page, because none of them joins two bands.
