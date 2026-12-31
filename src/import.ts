// npm run import [-- 2027-01] [--releases file.xml.gz --artists file.xml.gz] [--force]
// Updates data/ from one month's dumps. Without files it reads them while they download.
// It reads each dump twice: first to decide who gets in, then to collect their releases and profiles.
import { createReadStream } from 'node:fs';
import { readFile, rename } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { parseArgs } from 'node:util';
import { download } from './download.ts';
import { checkDrop, extract, extractArtists, put } from './extract.ts';
import { chooseActs } from './who.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { releases: { type: 'string' }, artists: { type: 'string' }, force: { type: 'boolean' } },
});
const month = positionals[0] || new Date().toISOString().slice(0, 7);
if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) throw new Error(`Expected a month such as 2027-01, not ${month}`);

const current = await readFile('data/source.json', 'utf8').then(
  (s) => JSON.parse(s).month as string,
  () => '',
);
if (current >= month && !values.force) {
  console.log(`Already on ${current}. Nothing to do.`);
  process.exit(0);
}

const stamp = `${month.replace('-', '')}01`;
const url = (name: string) =>
  `https://data.discogs.com/?download=${encodeURIComponent(`data/${month.slice(0, 4)}/discogs_${stamp}_${name}`)}`;
const res = await fetch(url('CHECKSUM.txt'), { signal: AbortSignal.timeout(30_000) });
if (res.status === 404) {
  console.log(`The ${month} dump is not published yet.`);
  process.exit(0);
}
if (!res.ok) throw new Error(`Could not read the checksums: HTTP ${res.status}`);
const checksums = await res.text();

const open = (kind: 'releases' | 'artists') => {
  const checksum = new RegExp(`^([0-9a-f]{64})\\s+\\S*_${kind}\\.xml\\.gz`, 'm').exec(checksums)?.[1];
  if (!checksum) throw new Error(`No checksum published for the ${kind} dump`);
  const file = values[kind];
  const source = file
    ? createReadStream(file, { highWaterMark: 1 << 20 })
    : Readable.from(download(url(`${kind}.xml.gz`)));
  let next = 0;
  const onProgress = (p: { bytesRead: number; scanned: number; matched: number }) => {
    if (p.bytesRead < next) return;
    next = p.bytesRead + 1e9;
    console.log(`${kind}: ${(p.bytesRead / 1e9).toFixed(1)} GB read, ${p.matched} kept`);
  };
  return { source, checksum, onProgress };
};

const { acts, keep } = await chooseActs(open('releases'), open('artists'));
console.log(`${acts.size} acts chosen.`);
const { releases, summary } = await extract({ ...open('releases'), labelIds: [], keep });
if (summary.failed.length)
  console.warn(
    `Skipped ${summary.failed.length} release(s) that could not be read: ${JSON.stringify(summary.failed.slice(0, 20))}`,
  );
if (summary.failed.length > releases.length / 1000)
  throw new Error('Too many releases could not be read. Has the dump format changed?');
if (!releases.length) throw new Error('No matching releases. Has the dump format changed?');
const before = await readFile('data/releases.jsonl', 'utf8').then(
  (s) => s.trim().split('\n').length,
  () => 0,
);
if (!values.force) checkDrop(before, releases.length);
const people = new Set(
  releases.flatMap((r) => [...r.artists, ...r.credits, ...r.tracks.flatMap((t) => t.artists)]).map((a) => a.artistId),
);
const artists = await extractArtists({ ...open('artists'), ids: people });

const lines = (rows: object[]) => rows.map((r) => `${JSON.stringify(r)}\n`).join('');
await rename('data/releases.jsonl', 'data/previous.jsonl').catch(() => {}); // for db/report.sql
await put('data/releases.jsonl', lines(releases));
await put('data/artists.jsonl', lines(artists));
await put('data/source.json', lines([{ month }])); // last, because it marks the month as done
console.log(
  `${month}: ${releases.length} releases and ${artists.length} artists, in ${Math.round(performance.now() / 1000)}s.`,
);
