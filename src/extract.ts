import { createHash } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { parseArtist, parseRelease, type Artist, type Release } from './parse.ts';
import { RecordSplitter } from './split.ts';

export interface ExtractOptions {
  source: Readable;
  labelIds: number[];
  /** Also keep every release by these main artists, on any label. */
  artistIds?: Set<number>;
  gzip?: boolean;
  /** Expected SHA-256 of the file as downloaded. */
  checksum?: string;
  onProgress?: (p: { bytesRead: number; scanned: number; matched: number }) => void;
}
export interface Summary {
  labelIds: number[];
  scanned: number;
  parsed: number;
  matched: number;
  failed: { near: string; error: string }[];
  compressedBytes: number;
  xmlBytes: number;
  seconds: number;
  peakMemoryMB: number;
  sha256: string;
}

type ScanOptions = Pick<ExtractOptions, 'source' | 'gzip' | 'checksum' | 'onProgress'>;

/** Unzips a dump and hands over its records one by one. */
async function scan(kind: 'release' | 'artist', opts: ScanOptions, kept: () => number, onRecord: (xml: Buffer) => void) {
  const splitter = new RecordSplitter(kind);
  const hash = createHash('sha256');
  let compressedBytes = 0, xmlBytes = 0, nextReport = performance.now() + 5000;
  const meter = new Transform({
    transform(chunk: Buffer, _enc, done) { compressedBytes += chunk.length; hash.update(chunk); done(null, chunk); },
  });
  const read = async (chunks: AsyncIterable<Buffer>) => {
    for await (const chunk of chunks) {
      xmlBytes += chunk.length;
      splitter.push(chunk, onRecord);
      if (opts.onProgress && performance.now() > nextReport) {
        opts.onProgress({ bytesRead: compressedBytes, scanned: splitter.count, matched: kept() });
        nextReport = performance.now() + 5000;
      }
    }
    splitter.finish();
  };
  if (opts.gzip === false) await pipeline(opts.source, meter, read);
  else await pipeline(opts.source, meter, createGunzip({ chunkSize: 1 << 20 }), read);

  const sha256 = hash.digest('hex');
  if (opts.checksum && opts.checksum.toLowerCase() !== sha256) {
    throw new Error(`Checksum mismatch: expected ${opts.checksum}, got ${sha256}. Nothing was written.`);
  }
  return { scanned: splitter.count, compressedBytes, xmlBytes, sha256 };
}

export async function extract(opts: ExtractOptions): Promise<{ releases: Release[]; summary: Summary }> {
  const started = performance.now();
  const wanted = new Set(opts.labelIds);
  // Cheap byte search first: only records that mention a wanted ID, as label or company, are parsed as XML.
  const needles = opts.labelIds.flatMap((id) => [Buffer.from(`id="${id}"`), Buffer.from(`<id>${id}</id>`)]);
  const follow = opts.artistIds;
  const byFollowed = (xml: Buffer) => {
    if (!follow?.size) return false;
    // The release's own artists come first. Track artists have their own list further down.
    const from = xml.indexOf('<artists>'), to = xml.indexOf('</artists>', from);
    for (const m of xml.toString('latin1', from, to).matchAll(/<id>(\d+)<\/id>/g)) if (follow.has(Number(m[1]))) return true;
    return false;
  };
  const releases: Release[] = [];
  const failed: Summary['failed'] = [];
  let parsed = 0;

  const stats = await scan('release', opts, () => releases.length, (xml) => {
    if (!needles.some((n) => xml.includes(n)) && !byFollowed(xml)) return;
    parsed++;
    try {
      const release = parseRelease(xml);
      release.companies = release.companies.filter((c) => wanted.has(c.labelId));
      // The byte search can also hit an artist, release or video whose own ID is the same number.
      if (release.companies.length || release.labels.some((l) => wanted.has(l.labelId)) || release.artists.some((a) => follow?.has(a.artistId))) releases.push(release);
    } catch (e) {
      failed.push({ near: xml.toString('utf8', 0, 120).trim(), error: String(e) });
    }
  });
  releases.sort((a, b) => a.id - b.id);
  return {
    releases,
    summary: {
      labelIds: opts.labelIds, parsed, matched: releases.length, failed, ...stats,
      seconds: Math.round((performance.now() - started) / 100) / 10,
      peakMemoryMB: Math.round(process.resourceUsage().maxRSS / 1024),
    },
  };
}

export async function extractArtists(opts: ScanOptions & { ids: Set<number> }): Promise<Artist[]> {
  const artists: Artist[] = [];
  await scan('artist', opts, () => artists.length, (xml) => {
    const at = xml.indexOf('<id>') + 4; // the artist's own ID comes first
    if (opts.ids.has(parseInt(xml.toString('latin1', at, at + 12), 10))) artists.push(parseArtist(xml));
  });
  return artists.sort((a, b) => a.id - b.id);
}

/** Discogs loses a few releases a month. Losing many means something is wrong with the dump. */
export function checkDrop(before: number, after: number): void {
  if (after < before * 0.9) throw new Error(`Only ${after} releases, down from ${before}. Nothing was written. If this is right, run it again with --force.`);
}

/** Writes beside the target, then renames, so a crash never leaves half a file. */
export async function put(target: string, body: string): Promise<void> {
  await writeFile(`${target}.tmp`, body);
  await rename(`${target}.tmp`, target);
}

export async function save(dir: string, releases: Release[], summary: Summary): Promise<void> {
  await mkdir(dir, { recursive: true });
  await put(join(dir, 'releases.jsonl'), releases.map((r) => JSON.stringify(r) + '\n').join(''));
  await put(join(dir, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
}
