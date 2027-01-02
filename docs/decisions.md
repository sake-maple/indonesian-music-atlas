# Decisions

Why the atlas is built the way it is, and what each choice costs. For what it does, see the [README](../README.md). For how to run it, see [Run and maintain the atlas](running.md).

## Data

### Monthly dumps, not the Discogs API

The API's terms forbid showing data that is more than six hours old, so every visit would depend on Discogs. The monthly dumps are free to use and can be loaded into a database of our own.

**The cost:** a fix on Discogs takes up to a month to arrive.

### A rule decides who is Indonesian, not a list

Discogs has no field for it. [`src/who.ts`](../src/who.ts) reads the act's profile, and if that doesn't say, looks at whether at least half its releases came out in Indonesia. A list would be more exact, but somebody would have to keep it up to date for thousands of acts.

**The cost:** an unusual profile can be misread. The fix belongs on Discogs, where everybody gets it.

### Possible duplicates are shown, never merged automatically

Two profiles with one name can be one person or two. A wrong merge invents a link between people who never met, and that is worse than a missing one. So likely pairs are [listed on the site](https://indonesian-music-atlas.vercel.app/duplicates), and only pairs checked by hand are merged, in [`db/manual.sql`](../db/manual.sql).

**The cost:** some people are on the map twice.

### All versions of an album are one record

A cassette, its CD and its reissue share one disc. A credit that only a later edition has carries that edition's year, and Connect avoids those credits unless there is no other way. The designer of a 2024 reissue didn't work with the 1977 band.

**The cost:** a credit can be original even though Discogs only lists it on the reissue. The atlas can't tell.

### A song is a title and a writer

Discogs has records and tracks, but no songs. A title alone doesn't tell: of two acts with the same title that both name a writer, only one pair in six names the same one. So [`src/songs.ts`](../src/songs.ts) looks for the same title and the same writer. A record that names no writer joins only when the title is clearly one song, and the page marks it with an open dot. Hiding the writers that are known and guessing them back was right 86% of the time.

**The cost:** some open dots are another song, and songs whose writer is hardly ever named have no page.

### Studios have a page, but no list

Only about one release in fifteen says on Discogs where it was recorded, and famous acts do no better: none of the 170 records by Koes Plus does. A page to browse studios would look complete and not be. So a record names its studio, which leads to the other records made there, and that page says that more are missing. A studio with one record has no link, because its page would only lead back.

**The cost:** you only find a studio through a record or by its name in search. A studio that has several profiles on Discogs, such as Musica, has several pages.

### New means new on Discogs

"New this month" compares two monthly data releases ([`src/news.ts`](../src/news.ts)). Most of what arrives is decades old, so the page says so and shows the age of everything first. A further edition of a known record isn't a new record, and compilations make no new connections, because the people on them often never met. In January 2027, two records in three were noise or goregrind, so those wait behind "Show all".

**The cost:** a duplicate that somebody adds to Discogs, or an act whose profile now says it is Indonesian, also counts as new.

### A day of the year only counts first editions

Only about one album in four has a full date on Discogs, and nearly all of those are from after 2000. "On this day" shows an album only if the date is from its earliest year, and not from a version marked as a reissue ([`DAY` in `src/queries.ts`](../src/queries.ts)). The opening page leaves out noise and goregrind, small scenes that date everything and would fill the strip every day ([`src/day.ts`](../src/day.ts)). The page of the day has them all.

**The cost:** many famous albums never have their day, because nobody has added it to Discogs.

## Database and API

### PostgreSQL, not a graph database

Finding a route between two acts is a graph problem, but the rest is search, lists and totals, which PostgreSQL does well. One database is less to run than two. [`src/route.ts`](../src/route.ts) searches from both ends at once and always grows the smaller side, so it reads a small part of the links.

**The cost:** the search is our own code. It has to be tested and explained like any other part.

### Work things out once a month, not on every visit

The data changes once a month, so [`db/prepare.sql`](../db/prepare.sql) turns the slow parts into tables after each load, and [`src/load-map.ts`](../src/load-map.ts) works out where every act is on the whole map.

**The cost:** a load takes longer, and a change to those parts needs a new load.

### New data is built beside the old, then swapped

A load fills a schema of its own, `next`, and [`db/swap.sql`](../db/swap.sql) trades places at the end. Before that, the site failed for about 90 seconds during each load. If a check fails, the old data stays.

**The cost:** the database needs room for both for a moment.

### Every address has one spelling

Vercel keeps a copy of each answer. If `/artists/12` and `/artists/012` both worked, every extra spelling would reach the database again, and both hosts are free plans with a monthly limit. So the API refuses unknown parameters and second spellings before it asks the database anything.

**The cost:** a new parameter has to be added to the route's schema in [`src/api.ts`](../src/api.ts), or it gets a 400.

### The browser knows the date, and does the picking

Vercel keeps answers for 30 days, so an answer about "today" or a random one would stay the same for everybody. So the browser sends its own date, which is also right in every time zone, and "Surprise me" gets one list a month and picks from it itself. That makes at most 367 answers to keep.

**The cost:** the first visitor of a day may wait for the database, so the opening page shows that strip after the rest.

### The contact form is an email, not an inbox of our own

The form sends one email through [Resend](https://resend.com) ([`src/contact.ts`](../src/contact.ts)) and saves nothing, so there are no messages to protect, and the site's database user can still only read. The address it goes to is a setting in Vercel, not in this repo. A hidden box catches simple robots, a rule in Vercel's firewall limits each visitor, and there is no puzzle to solve.

**The cost:** if Resend is down, or its 100 emails a day are used up, the message isn't sent. The page says so and keeps the text.

### Statistics from the host, without cookies

Vercel already runs the site, so its own analytics, speed measurements and traces need no other service and no cookies. Pages are counted per kind, because 90,000 addresses with one visit each say nothing. [`src/spans.ts`](../src/spans.ts) gives every query a name in the traces, and never records what somebody typed.

**The cost:** the tracing code adds about 50 ms when a function starts cold, and the free plan keeps logs for only an hour.

### The import runs on my computer

Discogs refuses downloads from GitHub's servers, and disguising the import to get around that would be wrong. So `npm run update` runs by hand once a month and does the rest by itself.

**The cost:** without my computer there is no new data. Skipping a month does no harm.

## Site

### No build step for the server

Node runs the TypeScript directly, and Vite bundles only the site.

**The cost:** only TypeScript that can be stripped away is allowed, so no `enum`, for example.

### A canvas for the whole map, SVG for the charts

SVG is easier to style and to make accessible, so the charts use it. The whole map has over 13,000 dots, which is too many for SVG, so [`web/src/map/whole.ts`](../web/src/map/whole.ts) draws it on a canvas.

**The cost:** a canvas is one picture to a screen reader, so the map also has a search box and an index in text.

### The page is a file, but its title is made for each address

Apps that show a preview of a shared link don't run the site's code, so the title and picture have to be in the page they get. Rendering whole pages on the server would mean running Vue there too. Instead, [`src/pages.ts`](../src/pages.ts) looks up only a name and a few numbers, puts them into the built page, and [`src/picture.ts`](../src/picture.ts) draws the name on a cassette when an app asks for the picture. If the database is slow, the page goes out without its own title.

**The cost:** the first visitor to a page waits for a small query. And search engines are told about some 1,700 pages of about 90,000, because a crawler going through all of them could use up the free database's month.

### Listening links are searches

Discogs has no links to Spotify or YouTube. Links to exact albums would have to be found and kept up to date by hand, so the site links to a search for the act and the title.

**The cost:** sometimes the search finds nothing.
