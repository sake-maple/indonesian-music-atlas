import { createReadStream } from 'node:fs';
import { parseArgs } from 'node:util';
import { extract, save } from './extract.ts';

const AKSARA = '180441';
const { values } = parseArgs({
  options: {
    input: { type: 'string', short: 'i' },
    'label-id': { type: 'string', multiple: true, default: [AKSARA] },
    out: { type: 'string', default: 'out' },
    checksum: { type: 'string' },
  },
});
const labelIds = values['label-id'].map(Number);
if (!values.input || labelIds.some((n) => !Number.isInteger(n) || n <= 0)) {
  console.error(
    'Usage: npm run extract -- --input <releases.xml.gz | -> [--label-id 180441] [--out out] [--checksum <sha256>]',
  );
  process.exit(2);
}
try {
  const { releases, summary } = await extract({
    source: values.input === '-' ? process.stdin : createReadStream(values.input, { highWaterMark: 1 << 20 }),
    gzip: !values.input.endsWith('.xml'),
    labelIds,
    checksum: values.checksum,
    onProgress: (p) =>
      console.error(
        `${(p.bytesRead / 1e9).toFixed(2)} GB read, ${p.scanned.toLocaleString('en')} releases scanned, ${p.matched} kept`,
      ),
  });
  await save(values.out, releases, summary);
  console.log(
    `Kept ${summary.matched} of ${summary.scanned.toLocaleString('en')} releases in ${summary.seconds}s, using at most ${summary.peakMemoryMB} MB of memory.`,
  );
  if (summary.failed.length) {
    console.error(`${summary.failed.length} matching release(s) could not be read. See ${values.out}/summary.json.`);
    process.exitCode = 1;
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
