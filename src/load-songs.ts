// The last part of `npm run db:load`: finds the songs that several acts recorded, and saves them for the site.
// It runs after the load, so until it finishes the site shows the previous songs.
import { db } from './load-db.ts';
import { findSongs } from './songs.ts';

/** Who each record and song is by, and who wrote each song. The other credits don't matter here. */
const TRACKS = `
select r.id, al.album_id as "albumId", r.title, r.year, r.songs, c.credits from releases r join albums al on al.release_id = r.id, lateral (
  select json_agg(json_build_object('artistId', a.id, 'name', coalesce(a.display_name, c.credited_as), 'creditedAs', c.credited_as, 'kind', c.kind, 'role', c.role, 'tracks', c.tracks) order by c.id) as credits
  from credits c left join artist_aliases x on x.alias_id = c.artist_id left join artists a on a.id = coalesce(x.artist_id, c.artist_id)
  where c.release_id = r.id and a.flag is distinct from 'placeholder' and (c.kind <> 'credit' or (c.tracks is not null and c.role ~* '(by|songwriter)$'))) c
where c.credits is not null and r.songs <> '[]'`;
const SAME = `select artist_id as a, alias_id as b from discogs_aliases union all select a_id, b_id from possible_duplicates order by 1, 2`;

const client = await db.connect();
try {
  const [tracks, same] = [await client.query(TRACKS), await client.query(SAME)];
  const { songs, places } = findSongs(
    tracks.rows,
    same.rows.map((p) => [p.a, p.b]),
  );
  const save = (sql: string, rows: object[]) => client.query(sql, [JSON.stringify(rows)]);
  await client.query('begin; delete from songs; delete from song_places');
  await save(
    `insert into songs select * from json_to_recordset($1) x(id text, title text, writers jsonb, either boolean, act_count int, named int, acts json)`,
    songs.map((s) => ({ ...s, act_count: s.acts.length })),
  );
  await save(
    `insert into song_places select * from json_to_recordset($1) x("releaseId" int, line int, "songId" text)`,
    places,
  );
  await client.query('commit');
  console.log(`Songs: ${songs.length}, the most recorded by ${songs[0]?.acts.length ?? 0} acts.`);
} finally {
  client.release();
  await db.end();
}
