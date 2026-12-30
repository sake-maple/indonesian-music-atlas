import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { chooseActs, says } from '../src/who.ts';
import { artist, dump } from './fixture.ts';

test('reads from a profile whether an act is Indonesian', () => {
  for (const p of ['Indonesian rock band from Bandung.', 'Singer based in Jakarta, Indonesia. Worked with Dutch musicians.', 'Rock band from [url=x]Surabaya[/url].', 'English: Indonesian pop singer.']) assert.equal(says(p), 1, p);
  for (const p of ['Dutch singer, born in Jakarta, Indonesia.', 'American jazz musician who played Indonesian gamelan.', 'Dutch-Indonesian guitarist.', 'Band from London, England.']) assert.equal(says(p), -1, p);
  for (const p of ['', 'Rock band.', 'Singer of Indonesian descent.']) assert.equal(says(p), 0, p);
  // A birthplace is enough, unless the profile also mentions another country. Then the releases decide.
  for (const p of ['Born in Bali, Indonesia, 25 June 2003, he has performed since 2013.', 'Trance producer born and raised in Jakarta, Indonesia.', 'Born 1931 in Bandung, Dutch East Indies.', 'Indonesian pianist, born in Jakarta. Studied in the Netherlands.']) assert.equal(says(p), 1, p);
  for (const p of ['Born 1907 in Bandung, Indonesia, died 1987 in Maarheeze, Netherlands. A leading figure in Dutch music.', 'Born in 1956, in Denpasar, Bali. His father brought cassettes from the United States.']) assert.equal(says(p), 0, p);
});

test('chooses acts by profile, then by where their releases came out, and compilations by who is on them', async () => {
  let id = 0;
  const release = (country: string, main: number, tracks: number[] = [], credit = 0) => `<release id="${++id}"><artists>${artist(main, 'Name')}</artists><title>T</title><country>${country}</country>` +
    `<extraartists>${credit ? artist(credit, 'Name') : ''}</extraartists><tracklist>${tracks.map((t) => `<track><title>S</title><artists>${artist(t, 'Name')}</artists><extraartists>${artist(1, 'Name')}</extraartists></track>`).join('')}</tracklist></release>`;
  const profile = (n: number, name: string, text: string) => `<artist><id>${n}</id><name>${name}</name><profile>${text}</profile></artist>`;
  const releases = [
    release('Netherlands', 1),                                   // kept: the profile says Indonesian
    release('Indonesia', 2),                                     // the profile says foreign
    release('Indonesia', 3), release('Japan', 3),                // both kept: half came out in Indonesia
    release('Indonesia', 4), release('UK', 4), release('US', 4), // mostly foreign
    release('Germany', 2, [], 1),                                // only a credit
    release('Indonesia', 194, [1, 3, 2, 99]),                    // kept: two of three known acts. 99 has no release
    release('US', 194, [1, 98, 97]),                             // abroad, unknown names count against it
    release('Indonesia', 194),                                   // names nobody
    release('Indonesia', 5),                                     // kept: a real act, because of the number
  ];
  const artists = `<artists>\n${[profile(1, 'A', 'Indonesian band.'), profile(2, 'B', 'British band.'), profile(3, 'C', ''), profile(4, 'D', ''), profile(5, 'Anonymous (3)', '')].join('\n')}\n</artists>`;
  const from = (xml: string) => ({ source: Readable.from([Buffer.from(xml)]), gzip: false });
  const { acts, keep } = await chooseActs(from(dump(...releases)), from(artists));
  assert.deepEqual([...acts], [1, 3, 5]);
  assert.deepEqual(releases.flatMap((xml, i) => (keep(Buffer.from(xml)) ? i + 1 : [])), [1, 3, 4, 9, 12]);
});
