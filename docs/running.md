# Run and maintain the atlas

How to update the data, run the site on your computer, and put it online. For what the atlas is and how it works, see the [README](../README.md).

## Monthly import

Once a month, a few days after the 1st, run this on your computer:

```sh
npm run update
```

It reads the [Discogs data dumps](https://data.discogs.com/) while they download, decides who gets in, collects their releases, loads them into your local database and compares them with last month. If every check passes, it saves the data as a [GitHub release](../../../releases) with a report of what changed, and GitHub puts it online.

- **It needs no review**, and skipping a month does no harm. For an earlier month, use `npm run update -- 2027-01`.
- **If it fails**, nothing goes online. Run it again: it skips what is already done. Losing more than a tenth of the releases also counts as a failure.
- **Set up once:** `brew install gh`, then `gh auth login` with the GitHub account that owns this repo.

It can't run on GitHub itself, because Discogs refuses downloads from GitHub's servers. [`import.yml`](../.github/workflows/import.yml) is kept without a schedule, in case that changes.

To import without putting anything online:

```sh
npm install
npm run import -- 2027-01
npm run db:load
npm run db:report
```

The import reads the dumps twice, about 24 GB, but stores almost nothing. If you already have the files, add `--releases <file> --artists <file>`. From disk it takes under 5 minutes.

It writes `data/releases.jsonl`, `data/artists.jsonl` (band members, aliases and name variations) and `data/source.json` (the month). They are too big for Git. To skip the import, download `atlas-data.tar.gz` from the newest release into this folder and unpack it with `tar -xzf atlas-data.tar.gz`. `npm run data:pack` makes that file from `data/`.

### Who gets in

| | Gets in |
| --- | --- |
| The act's Discogs profile says it is Indonesian | Yes, with its records from every country |
| The profile says it is foreign | No, unless it shares a record with an act that is in |
| The profile doesn't say, or only gives a birthplace in Indonesia and also mentions another country | Yes, if at least half its releases came out in Indonesia |
| A compilation by various artists | Yes, if at least half its known acts are in |

The rule is in `src/who.ts`. There is no list to maintain: fix a mistake on Discogs, and it arrives with a later import.

## Load it into PostgreSQL

You need PostgreSQL 18 running locally, with `psql` on your `PATH`. Create the database once:

```sh
createdb indonesian_music_atlas
```

Then, after each import:

```sh
npm run db:load
```

This rebuilds every table from `data/`, applies the hand-made fixes in `db/manual.sql`, then prepares what Connect and search read (`db/prepare.sql`). It builds the new tables next to the old ones and swaps them at the very end (`db/swap.sql`), so the site keeps working during a load. It is one transaction, so a failed load changes nothing. After it, `src/load-map.ts` works out the whole map, `src/load-songs.ts` the songs and `src/load-news.ts` what is new since `data/previous.jsonl`. **Edits made directly in the database are lost on the next load.** Put them in `db/manual.sql`.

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
| `/search?q=narotama` | Up to 20 artists, albums and labels, including misspelled names, and up to 3 songs, after matching genres and styles. Each has its number of records and first and last year. `spelling` is the other name that matched. The text can have 60 characters. Add `&artistsOnly=true` for artists alone |
| `/artists/3867211` | An artist, with every release and role |
| `/releases/5224981` | A release, with its credits, other versions, and the studios where any version was recorded |
| `/songs/bengawansolo-2279221` | A song: who wrote it, every act that recorded it, and the writer's other songs. The address is the title in plain letters and the writer's ID |
| `/route?from=6867973&to=7240217` | The shortest route between two artists, through records and band members. `steps` is empty if there is none, and `map` holds its part of the map. Add `&skipCompilations=true` to avoid compilations |
| `/duplicates?q=eko&skip=100` | Pairs of profiles that may be one person, 100 at a time, and how many there are. Both parts are optional |
| `/start` | The opening page: decades, genres, the most recorded songs, acts to start from and a summary of what is new |
| `/new?month=2027-01` | What a month brought: records, acts and names that share a record for the first time. Without `month`, the latest |
| `/day?day=01-02` | The records that came out on 2 January of any year, from old to new. `picks` are the few for the opening page |
| `/surprises` | The IDs that "Surprise me" picks from: acts, records and songs |
| `/group?kind=era&id=2000` | The records and acts of a decade. Also `kind=genre&name=Jazz`, `kind=style&name=Punk` `kind=label&id=482669` and `kind=studio&id=287942`. Lists stop at 100 |
| `/map?open=a3675544` | One artist (`a`) or release (`r`), and what is next to it |
| `POST /contact` | Sends a visitor's `name`, `email` and `message` to the owner by email, and answers 204. Nothing is saved |
| `/whole` | The whole map: every act with its place, and the lines between them. `npm run db:load` works it out |

An address has one spelling, so that Vercel's copies are used: `/artists/01` gets a 400. A parameter that isn't in this table gets one too, so add a new one to the route's schema in `src/api.ts` too. The API keeps `/whole` in memory for an hour, so restart it to see a new map at once.

IDs are Discogs IDs. In a route, `nextVerified` is false when the link to the next step is an unverified credit.

`npm test` also needs PostgreSQL running and `psql` on your `PATH`. It creates and removes its own test databases.

`npm run test:browser` opens the site in Google Chrome and does what a visitor does: search, go back, find a route, read the stories, try again after an error, and look at pages on a phone. It uses `test/data/`, a small part of the real data. When a test fails, `out/browser/` holds a picture and a recording of it.

## Shared links

Every page but the opening one is answered by `api/page.ts`, which puts the page's title, a sentence and the address of its picture into the built `web/index.html`. Only then can WhatsApp or LinkedIn show them, because they don't run the site's code. `src/pages.ts` decides the words and `src/picture.ts` draws the cassette, at `/picture/<page>.png`. Vercel keeps both until the next deployment.

`npm run web` leaves this out: every page there has the title of the opening page until it has loaded. `npm run test:browser` has it.

The letters in the pictures come from `src/fonts/`: Sofia Sans Extra Condensed at weight 900 and Sofia Sans at 700, made from the files in `web/src/fonts/`. They have no Chinese, Japanese or Arabic, so such names get the picture of the opening page.

`/sitemap.xml` lists the pages that search engines may open: acts with 25 records or more, songs, decades, genres and stories. The others ask not to be listed, to stay within Neon's free plan.

## Add a story

1. Write it in `web/src/lib/stories.ts`, like the ones that are there. A story about one song can have its ID as `song`, for a link to everyone who recorded it.
2. Run `node test/browser/story-data.ts`. It copies the story's records from `data/` to `test/data/`, so the browser tests can check it.
3. Run `npm run test:browser`. It fails if a link in the story doesn't work.

## Put it online

[Vercel](https://vercel.com) runs the site and the API (`api/page.ts`, `api/index.ts`, `vercel.json`). [Neon](https://neon.com) runs the database. Both have free plans. Push this repo first, then set them up once:

1. **Neon:** create a project with PostgreSQL 18 in **AWS Singapore**. In its SQL editor, paste `db/reader.sql`, replace the password with a long random one, and run it. This makes `atlas_reader`, a user that can only read.
2. **GitHub:** in Neon, choose **Connect**, turn connection pooling **off**, and copy the owner's address. In the GitHub repo, open **Settings > Secrets and variables > Actions** and save it as a secret named `NEON_ADMIN_URL`. Then run `npm run update` on your computer.
3. **Vercel:** import the GitHub repo. Before deploying, add an environment variable named `DATABASE_URL`: Neon's address with connection pooling **on**, for the user `atlas_reader` and its password.
4. **Redeploy after an update:** in Vercel, open **Settings > Git > Deploy Hooks** and create one named `new-data` for the branch `main`. Save its address in GitHub as a secret named `VERCEL_DEPLOY_HOOK`, like the one in step 2.

5. **Contact form:** make a free account at [Resend](https://resend.com) with the email address that should get the messages, and create an API key that may only send. In Vercel, add two environment variables: `RESEND_API_KEY`, and `CONTACT_TO` with that same address. Deploy again, because a deployment keeps the variables it started with. Without them, the form says that the message wasn't sent.
6. **Limit the API:** in Vercel, open **Firewall > Rules** and make a rule: if **Request Path** starts with `/api/`, then **Rate Limit** to 60 requests in 60 seconds for each IP address, with **Too Many Requests (429)**. It protects the database and the contact form. The free plan has room for one rate limit, so don't make a second one for the form.

Never put any of these addresses or keys in a file or a commit.

After that it runs by itself. A push to `main` updates the site. After each import, and when `db/` changes on `main`, [`publish.yml`](../.github/workflows/publish.yml) loads the newest data release into Neon and compares it with the release before. A failed load keeps the old data. Vercel keeps copies of answers for up to 30 days, so after a load the site is deployed again, which starts without them. Without `VERCEL_DEPLOY_HOOK`, old answers stay until the next deployment.

## See how the site is doing

Everything is in the project on [Vercel](https://vercel.com/dashboard), and free. Turn it on once:

1. **Analytics** and **Speed Insights:** open each in the sidebar and choose **Enable** if it asks. Each starts with the next deployment.
2. **Traces:** open **Settings > Tracing**, choose **Add Sampling Rule**, and set **Production** to 100%.

| Where | What it shows | How long, on the free plan |
| --- | --- | --- |
| Analytics | Visitors, pages, countries and the sites they came from. **Routes** adds up all pages of one kind, such as `/artist/[id]` | A month, 50,000 page views a month |
| Speed Insights | One score for how fast real visitors see each kind of page | 7 days, 10,000 measurements in 30 days |
| Traces | What one request spent its time on: each query by name, and a new connection, which can also wake Neon | 3 days, 1 million spans a month |
| Logs | One line for each request that a function answered, and every error | 1 hour |
| Observability | Requests, errors, caching and calls to other services | 12 hours |

Past a limit, Vercel stops collecting and the site keeps running. Tracing then has to be turned on again by hand, in **Settings > Tracing**. These limits are from January 2027.

Vercel's Pro plan adds custom events, each web vital on its own, response times and more days. The site doesn't need it.

A line in the log looks like this. `queryMs` adds up all queries, so it can be more than `ms` when they ran at the same time:

```json
{"method":"GET","route":"/artists/:id","status":200,"ms":43,"queries":1,"queryMs":38,"connections":0}
```

An answer that Vercel still has a copy of doesn't reach a function, so it has no such line and no queries. Names, email addresses and messages from the contact form are never written down. What people search for is part of the address, so Vercel's own log and traces can show it until they are deleted.

`src/observe.ts` and `src/spans.ts` make the traces and the log, and `web/src/state/visits.ts` counts the pages. A query's name is the comment its SQL starts with, in `src/queries.ts`.

## Make a change

`main` is the live site, so changes go through a short-lived branch:

1. Update `main`, then branch from it. Name the branch after the change, such as `add-stories-tab`.
2. Run `npm run format`, which tidies the code. Then commit and push the branch, and open a pull request on GitHub.
3. Wait for [`test.yml`](../.github/workflows/test.yml) to pass, and look at Vercel's preview link. Previews read the live database, so changes in `db/` don't show there.
4. Choose **Squash and merge**, then delete the branch. Merging puts it online.

To undo a change, open its pull request and choose **Revert**.

## Other labels

`npm run extract -- --input releases.xml.gz --label-id 180441` reads a downloaded dump for any label and writes `releases.jsonl` and `summary.json` to `out/`. Repeat `--label-id` for several labels. `--out` changes the folder, and `--checksum` checks the file's SHA-256.

`npm run compare` checks the prototype's credits against `data/`.

## How the import works

```
.xml.gz -> SHA-256 -> gunzip -> split on </release> -> check the artist IDs as bytes -> parse XML -> JSONL
```

**Search before parsing.** Nearly all of the dump is irrelevant, so the importer cuts it into records as raw bytes and only parses the ones by a chosen act. When extracting a label instead, the byte search can hit an unrelated ID, so the parsed label is checked again.

**Memory doesn't grow with the file.** Only the current chunk, the matching releases and two counts per artist are held.

**Safe to run again.** Output is sorted, written to a temporary file and then renamed. The same dump always gives the same `releases.jsonl`.

**Cut-off downloads fail loudly.** A dump that ends early is an error, never a smaller result.

## Benchmark

`npm run bench` streams made-up releases. Measured in a cloud container, without gzip:

| Releases | XML | Time | Peak memory |
| --- | --- | --- | --- |
| 200,000 | 0.6 GB | 1.5 s | 146 MB |
| 1,000,000 | 3.1 GB | 7.5 s | 146 MB |

The real December 2026 dump has 19.7 million releases (63 GB of XML, 11.4 GB zipped). Extracting one label from disk took 80 seconds and 183 MB of memory on an Apple M2.
