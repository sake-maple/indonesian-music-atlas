import { createHash } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { parseRelease, type Release } from './parse.ts';
import { ReleaseSplitter } from './split.ts';

export interface ExtractOptions {
  source: Readable;
  labelIds: number[];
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

export async function extract(opts: ExtractOptions): Promise<{ releases: Release[]; summary: Summary }> {
  const started = performance.now();
  const wanted = new Set(opts.labelIds);
  // Cheap byte search first: only records that mention a wanted ID are parsed as XML.
  const needles = opts.labelIds.map((id) => Buffer.from(`id="${id}"`));
  const splitter = new ReleaseSplitter();
  const hash = createHash('sha256');
  const releases: Release[] = [];
  const failed: Summary['failed'] = [];
  let compressedBytes = 0, xmlBytes = 0, parsed = 0, nextReport = started + 5000;

  const onRelease = (xml: Buffer) => {
    if (!needles.some((n) => xml.includes(n))) return;
    parsed++;
    try {
      const release = parseRelease(xml);
      // The byte search can also hit a release or video whose own ID is the same number.
      if (release.labels.some((l) => wanted.has(l.labelId))) releases.push(release);
    } catch (e) {
      failed.push({ near: xml.toString('utf8', 0, 120).trim(), error: String(e) });
    }
  };
  const meter = new Transform({
    transform(chunk: Buffer, _enc, done) { compressedBytes += chunk.length; hash.update(chunk); done(null, chunk); },
  });
  const scan = async (chunks: AsyncIterable<Buffer>) => {
    for await (const chunk of chunks) {
      xmlBytes += chunk.length;
      splitter.push(chunk, onRelease);
      if (opts.onProgress && performance.now() > nextReport) {
        opts.onProgress({ bytesRead: compressedBytes, scanned: splitter.count, matched: releases.length });
        nextReport = performance.now() + 5000;
      }
    }
    splitter.finish();
  };
  if (opts.gzip === false) await pipeline(opts.source, meter, scan);
  else await pipeline(opts.source, meter, createGunzip({ chunkSize: 1 << 20 }), scan);

  const sha256 = hash.digest('hex');
  if (opts.checksum && opts.checksum.toLowerCase() !== sha256) {
    throw new Error(`Checksum mismatch: expected ${opts.checksum}, got ${sha256}. Nothing was written.`);
  }
  releases.sort((a, b) => a.id - b.id);
  return {
    releases,
    summary: {
      labelIds: opts.labelIds, scanned: splitter.count, parsed, matched: releases.length, failed,
      compressedBytes, xmlBytes,
      seconds: Math.round((performance.now() - started) / 100) / 10,
      peakMemoryMB: Math.round(process.resourceUsage().maxRSS / 1024),
      sha256,
    },
  };
}

/** Writes beside the target, then renames, so a crash never leaves half a file. */
export async function save(dir: string, releases: Release[], summary: Summary): Promise<void> {
  await mkdir(dir, { recursive: true });
  const put = async (name: string, body: string) => {
    const target = join(dir, name);
    await writeFile(`${target}.tmp`, body);
    await rename(`${target}.tmp`, target);
  };
  await put('releases.jsonl', releases.map((r) => JSON.stringify(r) + '\n').join(''));
  await put('summary.json', JSON.stringify(summary, null, 2) + '\n');
}
