// Streams made-up releases through the importer to check speed and flat memory use.
import { Readable } from 'node:stream';
import { extract } from '../src/extract.ts';
import { artist, release } from './fixture.ts';

const total = Number(process.argv[2] ?? 1_000_000);
const people = Array.from({ length: 12 }, (_, i) => artist(1000 + i, `Person ${i}`, 'Producer, Mixed By')).join('');
const tracks = Array.from(
  { length: 12 },
  (_, i) => `<track><position>${i + 1}</position><title>Song ${i}</title><duration>4:00</duration></track>`,
).join('');
function* xml() {
  yield Buffer.from('<releases>');
  for (let id = 1; id <= total; id += 1000) {
    yield Buffer.from(
      Array.from({ length: Math.min(1000, total - id + 1) }, (_, i) =>
        release(id + i, (id + i) % 100_000 === 0 ? 180441 : 5, { credits: people, tracks }),
      ).join('\n'),
    );
  }
  yield Buffer.from('</releases>');
}
const { summary: s } = await extract({
  source: Readable.from(xml(), { highWaterMark: 1 }),
  gzip: false,
  labelIds: [180441],
});
console.log(
  `${s.scanned.toLocaleString('en')} releases, ${(s.xmlBytes / 1e9).toFixed(1)} GB of XML, ${s.seconds}s, ${s.peakMemoryMB} MB peak, ${s.matched} kept`,
);
