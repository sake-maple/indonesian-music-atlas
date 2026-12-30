# Indonesian Music Atlas

Maps how Indonesian bands, records and people connect, built on Discogs data. The first version covers Aksara Records and the full discographies of its Indonesian acts, plus 36 connected acts. The goal is the whole Indonesian music scene.

## Monthly import

GitHub runs [`import.yml`](.github/workflows/import.yml) on the 3rd of each month, and again on the 6th, 9th and 12th in case the dump is late or a run fails. It reads the [Discogs data dumps](https://data.discogs.com/) while they download, keeps the releases on [Aksara Records](https://www.discogs.com/label/180441-Aksara-Records) or where Aksara had another role such as distributor, adds every release by the artists in `data/follow.json` from any label or country, and compares the result with last month.

- **It needs no review.** It commits the new data to `main` and puts it online. The run's page has a report of what changed, for anyone curious.
- **A failed run** changes nothing, and GitHub emails you. Losing more than a tenth of the releases also counts as a failure.

To run it by hand, use **Actions > Monthly import > Run workflow**.

On your own computer:

```sh
npm install
npm run import -- 2027-01
npm run db:load
npm run db:report
```

The import reads about 12 GB but stores almost nothing. If you already have the files, add `--releases <file> --artists <file>`. The report compares the loaded data with the last commit.

The results are in Git: `data/releases.jsonl`, `data/artists.jsonl` (band members, aliases and name variations) and `data/source.json` (the month).

## Load it into PostgreSQL

You need PostgreSQL 18 running locally, with `psql` on your `PATH`. Create the database once:

```sh
createdb indonesian_music_atlas
```

Then, after each import or `git pull`:

```sh
npm run db:load
```

This rebuilds every table from `data/`, applies the hand-made fixes in `db/manual.sql`, then prepares the table of links that Connect reads (`db/prepare.sql`). It is one transaction, so a failed load changes nothing. **Edits made directly in the database are lost on the next load.** Put them in `db/manual.sql`.

## Names and duplicates

| On Discogs | Here |
| --- | --- |
| Main name (PAN) | The name shown |
| Name variation (ANV): another spelling on the same profile | Found by search, never a duplicate |
| Alias: the same person on separate profiles, on purpose | "Also known as", never merged |
| Two profiles that may be one person by mistake | Flagged as a possible duplicate, never merged automatically |

Each load finds possible duplicates with `db/duplicates.sql`. Two similar names are not enough: the pair also needs a record, a colleague or a small label in common, or a listed spelling that looks alike. Some flags are still wrong and some duplicates are missed. The site lists them under **Possible duplicates**.

The best fix is on Discogs itself, because it arrives with a later import. To act sooner, add the pair to `merges` in `db/manual.sql`, or to `not_duplicates` to stop flagging it. A fix for a profile that Discogs later removes is skipped with a warning.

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
| `/search?q=narotama` | Up to 20 artists, albums and labels, including misspelled names, after matching genres and styles. Add `&artistsOnly=true` for artists alone |
| `/artists/3867211` | An artist, with every release and role |
| `/releases/5224981` | A release, with its credits and other versions |
| `/route?from=6867973&to=7240217` | The shortest route between two artists, through records and band members. `steps` is empty if there is none, and `map` holds its part of the map. Add `&skipCompilations=true` to avoid compilations |
| `/duplicates` | Every pair of profiles that may be one person |
| `/start` | The opening page: decades, genres and acts to start from |
| `/group?kind=era&id=2000` | The records and acts of a decade. Also `kind=genre&name=Jazz`, `kind=style&name=Punk` and `kind=label&id=482669`. Lists stop at 100 |
| `/map?open=a3675544,r5224981` | Up to five opened artists (`a`) and releases (`r`), and everything next to them |
| `/whole` | The whole map: every act with its place, and the lines between them. `npm run db:load` works it out |

IDs are Discogs IDs. Hidden releases return 404. In a route, `nextVerified` is false when the link to the next step is an unverified credit.

`npm test` also needs PostgreSQL running and `psql` on your `PATH`. It creates and removes its own test databases.

## Put it online

[Vercel](https://vercel.com) runs the site and the API (`api/index.ts`, `vercel.json`). [Neon](https://neon.com) runs the database. Both have free plans. Push this repo first, then set them up once:

1. **Neon:** create a project with PostgreSQL 18 in **AWS Singapore**. In its SQL editor, paste `db/reader.sql`, replace the password with a long random one, and run it. This makes `atlas_reader`, a user that can only read.
2. **GitHub:** in Neon, choose **Connect**, turn connection pooling **off**, and copy the owner's address. In the GitHub repo, open **Settings > Secrets and variables > Actions** and save it as a secret named `NEON_ADMIN_URL`. Then run **Actions > Publish data > Run workflow**, which loads the data.
3. **Vercel:** import the GitHub repo. Before deploying, add an environment variable named `DATABASE_URL`: Neon's address with connection pooling **on**, for the user `atlas_reader` and its password.

Never put either address in a file or a commit.

After that it runs by itself. A push to `main` updates the site. When `data/` or `db/` changes on `main`, including after a monthly import, [`publish.yml`](.github/workflows/publish.yml) loads it into Neon. A failed load keeps the old data. Vercel keeps copies of answers for an hour, then refreshes them in the background, so the first visit after an import may still show the old data.

## Make a change

`main` is the live site, so changes go through a short-lived branch:

1. Update `main`, then branch from it. Name the branch after the change, such as `add-stories-tab`.
2. Commit and push the branch, then open a pull request on GitHub.
3. Wait for [`test.yml`](.github/workflows/test.yml) to pass, and look at Vercel's preview link. Previews read the live database, so changes in `data/` or `db/` don't show there.
4. Choose **Squash and merge**, then delete the branch. Merging puts it online.

To undo a change, open its pull request and choose **Revert**. The monthly import is the one exception: it commits its data straight to `main`.

## Other labels

`npm run extract -- --input releases.xml.gz --label-id 180441` reads a downloaded dump for any label and writes `releases.jsonl` and `summary.json` to `out/`. Repeat `--label-id` for several labels. `--out` changes the folder, and `--checksum` checks the file's SHA-256.

`npm run compare` checks the prototype's credits against `data/`.

## How it works

```
.xml.gz -> SHA-256 -> gunzip -> split on </release> -> byte search for the label ID -> parse XML -> check label -> JSONL
```

**Search before parsing.** Nearly all of the dump is irrelevant, so the importer cuts it into records as raw bytes and only parses the ones containing the label's ID. That search can hit an unrelated ID, so the parsed label is checked again.

**Memory doesn't grow with the file.** Only the current chunk and the matching releases are held.

**Safe to run again.** Output is sorted, written to a temporary file and then renamed. The same dump always gives the same `releases.jsonl`.

**Cut-off downloads fail loudly.** A dump that ends early is an error, never a smaller result.

## Benchmark

`npm run bench` streams made-up releases. Measured in a cloud container, without gzip:

| Releases | XML | Time | Peak memory |
| --- | --- | --- | --- |
| 200,000 | 0.6 GB | 1.5 s | 146 MB |
| 1,000,000 | 3.1 GB | 7.5 s | 146 MB |

The real December 2026 dump has 19.7 million releases (63 GB of XML, 11.4 GB zipped). Reading it from disk took 80 seconds and 183 MB of memory on an Apple M2.

## Known limits

- Foreign albums that Aksara released locally, such as The Whitest Boy Alive's *Dreams*, are imported but hidden. The list of foreign acts in `db/manual.sql` is kept by hand.
- Only acts in `data/follow.json` are followed to other labels. After editing that list, run `npm run import -- 2027-01 --force` with the current month.
- Band members come from the artists dump, without dates, so current and past members look the same. The map and Connect use the ones who are also credited on a record here. Other members are only names on the band's page.

Uses Discogs data but is not affiliated with, sponsored or endorsed by Discogs.
