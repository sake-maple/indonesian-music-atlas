// The last part of `npm run db:load`: compares the new data with the data before it, in data/previous.jsonl, and saves what is new.
// Every month stays in the table, because each load only has the two latest.
import { createReadStream, existsSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { db } from './load-db.ts';
import { findNews, type Album, type Credit } from './news.ts';

const BEFORE = 'data/previous.jsonl';
/** Each album, with the credits of these releases. $1: releases of the data before. Later editions of an album that was there are no new record. */
const FRESH = `
with known as (select distinct album_id from albums where release_id = any($1)),
  fresh as (select album_id, array_agg(release_id) as ids, min(r.year) as year, bool_or(compilation) as various
    from albums join releases r on r.id = release_id where album_id not in (select album_id from known) group by 1)
select f.album_id as id, r.title, f.year, f.various,
  array(select distinct unnest(v.styles) from releases v where v.id = any(f.ids)) as styles, (
  select coalesce(json_agg(json_build_object('artistId', a.id, 'name', a.display_name, 'kind', c.kind, 'role', c.role, 'tracks', c.tracks) order by c.release_id <> f.album_id, c.id), '[]')
  from credits c left join artist_aliases x on x.alias_id = c.artist_id join artists a on a.id = coalesce(x.artist_id, c.artist_id)
  where c.release_id = any(f.ids) and a.flag is null and c.verified) as credits
from fresh f join releases r on r.id = f.album_id order by f.album_id`;
const EDITIONS = `select count(distinct album_id)::int as n from albums where release_id <> all($1) and album_id in (select album_id from albums where release_id = any($1))`;
const SAME = `select artist_id as a, alias_id as b from discogs_aliases union select a_id, b_id from possible_duplicates`;

interface Person {
  artistId: number;
  name: string;
  role?: string | null;
  tracks?: string | null;
}
/** The records of the data before, with duplicate profiles merged as they are now. */
async function readBefore(ids: number[], merged: Map<number, number>, nobody: Set<number>): Promise<Album[]> {
  const albums = new Map<number, Album>();
  for await (const line of createInterface({ input: createReadStream(BEFORE), crlfDelay: Infinity })) {
    if (!line) continue;
    const doc = JSON.parse(line);
    ids.push(doc.id);
    const credit = (p: Person, kind: Credit['kind'], tracks: string | null): Credit[] =>
      p.artistId > 0 && !nobody.has(p.artistId)
        ? [{ artistId: merged.get(p.artistId) ?? p.artistId, name: p.name, kind, role: p.role ?? null, tracks }]
        : [];
    const credits = [
      ...doc.artists.flatMap((p: Person) => credit(p, 'main', null)),
      ...doc.tracks.flatMap((t: { position: string; title: string; artists: Person[] }) =>
        t.artists.flatMap((p) => credit(p, 'track', t.position || t.title)),
      ),
      ...doc.credits.flatMap((p: Person) => credit(p, 'credit', p.tracks ?? null)),
    ];
    const id = doc.masterId ?? -doc.id,
      various = doc.artists.some((p: Person) => nobody.has(p.artistId)),
      album = albums.get(id);
    if (album) {
      album.credits.push(...credits);
      album.various ||= various;
    } else albums.set(id, { id, title: doc.title, year: doc.year, various, credits });
  }
  return [...albums.values()];
}

try {
  if (!existsSync(BEFORE)) console.log('News: no earlier data to compare with.');
  else {
    const rows = async (sql: string, values: unknown[] = []) => (await db.query(sql, values)).rows;
    const merged = new Map((await rows('select * from artist_aliases')).map((x) => [x.alias_id, x.artist_id]));
    const nobody = new Set((await rows("select id from artists where flag = 'placeholder'")).map((a) => a.id));
    const ids: number[] = [],
      before = await readBefore(ids, merged, nobody);
    const news = findNews({
      month: (await rows('select month from source'))[0].month,
      before,
      fresh: await rows(FRESH, [ids]),
      members: await rows('select band_id as "bandId", member_id as "memberId" from memberships'),
      same: (await rows(SAME)).map((p) => [p.a, p.b]),
      editions: (await rows(EDITIONS, [ids]))[0].n,
    });
    // The same data twice says nothing about the month, so what was found earlier stays.
    if (news.records.length)
      await db.query('insert into news values ($1, $2) on conflict (month) do update set doc = excluded.doc', [
        news.month,
        JSON.stringify(news),
      ]);
    console.log(
      `News of ${news.month}: ${news.records.length} records, ${news.acts.length} acts and ${news.pairCount} pairs, in ${Math.round(performance.now() / 1000)}s.`,
    );
  }
} finally {
  await db.end();
}
