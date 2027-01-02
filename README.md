# Indonesian Music Atlas

**[indonesian-music-atlas.vercel.app](https://indonesian-music-atlas.vercel.app)**

A map of how Indonesian bands, records and people connect: who played on whose record, who was in which band, and how to get from one act to another.

[![The opening page: a story drawn as a chart, with a strip of tape for each person and a dot for each record they are on, above a row of cassettes for the decades](docs/first-screen.jpg)](https://indonesian-music-atlas.vercel.app)

It holds 13,167 acts and 30,052 records, from the 1920s to today (December 2026), built from the data [Discogs](https://www.discogs.com/) publishes every month.

- **[Stories](https://indonesian-music-atlas.vercel.app/stories):** short tales of who worked with whom, each with a chart
- **[Connect](https://indonesian-music-atlas.vercel.app/route/2305947/1175876):** pick two names and see the records and people between them, such as God Bless to White Shoes And The Couples Company in 5 steps
- **[Explore](https://indonesian-music-atlas.vercel.app/):** start from an act, decade, genre or label, and click your way from one to the next
- **[Songs](https://indonesian-music-atlas.vercel.app/song/bengawansolo-2279221):** everyone who recorded a song, decade by decade, such as the 82 acts with Bengawan Solo
- **New this month:** the records, acts and connections that each monthly update brought, and how old they really are
- **[On this day](https://indonesian-music-atlas.vercel.app/on-this-day):** what came out on today's date in other years. Or press **Surprise me** for a random act, record or song
- **[Whole map](https://indonesian-music-atlas.vercel.app/map):** every act at once. Find anyone on it, and see who they are linked to
- **[In Indonesian](https://indonesian-music-atlas.vercel.app/id):** the opening page, search and every act's page, with the rest to follow

Made by [「ＲＩＣＫ」](https://github.com/sake-maple).

## How it works

```mermaid
flowchart LR
  A[Discogs monthly dumps] -->|import, on my computer| B[Data file on a GitHub release]
  B -->|GitHub Actions| C[(PostgreSQL on Neon)]
  C --> D[Fastify API on Vercel]
  D --> E[Vue and D3 site]
```

TypeScript throughout, run directly by Node without a build step. Only the site itself is bundled, with Vite. The data updates with one command a month, and nothing waits for a review by hand.

## The interesting problems

**A designer who worked on a 1977 album in 2024.** All versions of an album share one disc on the map, so the designer of a 2024 vinyl reissue of *Badai Pasti Berlalu* looked like part of the 1977 session, and Connect used that to link musicians who never worked together. About 2,600 of 142,720 links had this problem. Now each one shows the year of its edition, and routes use original credits when they can.

**Finding 37,167 releases among 19.7 million.** The releases dump is 63 GB of XML. The importer cuts it into records as raw bytes, looks for the artist IDs it wants, and only parses the matches. From disk, the whole import takes under 5 minutes, and memory doesn't grow with the size of the dump.

**Who counts as Indonesian?** Discogs has no field for it, and the country of a release isn't enough: foreign records are pressed in Indonesia, and Indonesian ones abroad. So [a rule](src/who.ts) reads the act's profile, and falls back to where most of its records came out. There is no list to keep up to date.

**The same person, twice.** Discogs has duplicate profiles, but also aliases that are separate on purpose, and different people who share a name. The atlas flags likely duplicates only when something besides the name supports it, such as a shared record, and [shows them](https://indonesian-music-atlas.vercel.app/duplicates) instead of merging them automatically. The only merges are 37 profiles I checked by hand, [listed in one file](db/manual.sql).

**Who else recorded this song?** Discogs has no songs, only the tracks of each record, and most tracks name no writer. A title alone is wrong five times out of six. So [a song](src/songs.ts) is a title plus a writer, in old and new spelling, and a record without a writer joins only when its title clearly is one song. That gives 1,011 songs that at least three acts recorded, and each page shows which matches are sure.

**Shortest routes without a graph database.** [Connect](src/route.ts) searches from both ends at once, always growing the smaller side, until the two meet. In plain PostgreSQL a typical route takes about 65 ms, down from half a second before band members had a table of their own. With compilations skipped, two people on different songs of one record don't count as a link, unless the record's main artist worked with both. So the search also remembers how it reached each record.

**Drawing 13,167 dots smoothly.** Redrawing every line on each movement took 231 ms a frame in Firefox. Keeping the lines as a picture that moves with the map, and redrawing it when the map stops, brought that down to 24 ms.

[How it was built](https://indonesian-music-atlas.vercel.app/how-it-was-built) plays back a real route search, round by round. [Decisions](docs/decisions.md) explains the bigger choices, and what each one costs.

## Known limits

- The atlas only knows what people have added to Discogs. Fix a mistake there, and it arrives with a later monthly update.
- Whether an act is Indonesian is read from the start of its Discogs profile, so an unusual sentence can be misread. An act without a profile that mostly released abroad is missed.
- Discogs lists band members without dates, so current and past members look the same.
- A credit that only a reissue lists may still be original. The atlas can't tell, so it shows the edition's year.
- A reissue that Discogs files on its own, instead of under the original album, still looks like a new record. About 320 albums in the atlas exist only as reissues.

## Run it yourself

You need Node 22.18 or newer and PostgreSQL 18. Download `atlas-data.tar.gz` from the [newest release](../../releases/latest) into this folder, then:

```sh
tar -xzf atlas-data.tar.gz
npm install
createdb indonesian_music_atlas
npm run db:load
npm start      # the API
npm run web    # the site, in a second terminal
```

Open http://localhost:5173. [docs/running.md](docs/running.md) covers the monthly import, the API, tests and hosting.

## Licence

The code is under the [MIT licence](LICENSE), and the Sofia Sans fonts are under the [SIL Open Font License](web/src/fonts/OFL.txt). The data comes from the [Discogs data dumps](https://data.discogs.com/), which Discogs releases under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). This project uses Discogs data but is not affiliated with, sponsored or endorsed by Discogs.
