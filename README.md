# Indonesian Music Atlas

Maps how Indonesian bands, records and people connect, built on Discogs data. The first version covers Aksara Records only. The goal is the whole Indonesian music scene.

## The importer

Streams the monthly [Discogs data dump](https://data.discogs.com/) and keeps only the releases on one label. By default that is [Aksara Records](https://www.discogs.com/label/180441-Aksara-Records), Discogs label 180441.

This is step 1 of the atlas. It answers one question: is the real data good enough to replace the prototype's hand-collected credits?

## Run it

You need Node.js 22.18 or newer. There is no build step.

```sh
npm install
npm test
```

**Option A: keep the dump.** Best if you will run this more than once. The December 2026 file is 11.4 GB. If the download breaks, run the same `curl` command again and `-C -` resumes it.

```sh
mkdir -p dumps
curl -fL -C - -o dumps/releases.xml.gz 'https://data.discogs.com/?download=data%2F2026%2Fdiscogs_20261201_releases.xml.gz'
npm run extract -- --input dumps/releases.xml.gz
```

**Option B: read it while it downloads.** Uses almost no disk space, but every run downloads everything again.

```sh
curl -fL 'https://data.discogs.com/?download=data%2F2026%2Fdiscogs_20261201_releases.xml.gz' | npm run extract -- --input -
```

For a later month, change both dates in the address. With option A, also move or delete the old file first, or `curl` will try to resume from it.

Then compare the result with the prototype:

```sh
npm run compare
```

For each record it lists the credits Discogs confirms, the ones Discogs doesn't have, and people the prototype missed.

## Load it into PostgreSQL

You need PostgreSQL 18 running locally, with `psql` on your `PATH`. Create the database once:

```sh
createdb indonesian_music_atlas
```

Then, after each extract:

```sh
npm run db:load
```

This rebuilds every table from `out/releases.jsonl`, then applies the hand-made fixes in `db/manual.sql`. It is one transaction, so a failed load changes nothing. **Edits made directly in the database are lost on the next load.** Put them in `db/manual.sql`.

## Run the site

After loading the database, start the API and the site in two terminals:

```sh
npm start
npm run web
```

Then open http://localhost:5173. `npm run web:build` makes the production files in `web/dist`. If the API runs elsewhere, set `API_URL` before `npm run web`.

## The API

`npm start` listens on http://127.0.0.1:3100. `npm run dev` restarts it when a file changes. Set `PORT`, `HOST` or `DATABASE_URL` to change the defaults.

| Request | Returns |
| --- | --- |
| `/search?q=narotama` | Up to 20 artists and albums, including misspelled names |
| `/artists/3867211` | An artist, with every release and role |
| `/releases/5224981` | A release, with its credits and other versions |
| `/route?from=6867973&to=7240217` | The shortest route between two artists. `steps` is empty if there is none. Add `&skipCompilations=true` to avoid compilations |
| `/graph` | Everything the map draws, with one entry per album |

IDs are Discogs IDs. Hidden releases return 404. In a route, `nextVerified` is false when the link to the next step is an unverified credit.

`npm test` also needs PostgreSQL running. It creates and removes its own `indonesian_music_atlas_test` database.

## Options

| Option | Default | Meaning |
| --- | --- | --- |
| `--input` | required | A `.xml.gz` or `.xml` file, or `-` for standard input (gzip) |
| `--label-id` | `180441` | Discogs label ID. Repeat it for several labels |
| `--out` | `out` | Folder for the results |
| `--checksum` | none | SHA-256 from that month's `CHECKSUM.txt`. A mismatch writes nothing |

## Output

- `out/releases.jsonl`: one release per line, sorted by ID
- `out/summary.json`: counts, time, peak memory, the dump's SHA-256 and any records that could not be read

## How it works

```
.xml.gz -> SHA-256 -> gunzip -> split on </release> -> byte search for the label ID -> parse XML -> check label -> JSONL
```

**Search before parsing.** Nearly all of the dump is irrelevant, so the importer cuts it into records as raw bytes and only parses the ones containing `id="180441"`. That search can hit an unrelated ID, so the parsed label is checked again.

**Memory doesn't grow with the file.** Only the current chunk and the matching releases are held.

**Safe to run again.** Output is sorted, written to a temporary file and then renamed. The same dump always gives the same `releases.jsonl`.

**Cut-off downloads fail loudly.** A dump that ends early is an error, never a smaller result.

## Benchmark

`npm run bench` streams made-up releases. Measured in a cloud container, without gzip:

| Releases | XML | Time | Peak memory |
| --- | --- | --- | --- |
| 200,000 | 0.6 GB | 1.5 s | 146 MB |
| 1,000,000 | 3.1 GB | 7.5 s | 146 MB |

Real dumps add decompression and disk time. Replace this table with your own numbers from `out/summary.json`.

## Known limits

- The label filter also keeps foreign albums that Aksara released locally, such as The Whitest Boy Alive's *Dreams*. The atlas has to decide whether to show them.
- Reissues on other labels, such as the Demajors LPs, are not included.
- Band membership is not in the releases dump. It is in the artists dump, which a later step will read.

Uses Discogs data but is not affiliated with, sponsored or endorsed by Discogs.
