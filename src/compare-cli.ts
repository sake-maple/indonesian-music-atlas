import { readFile } from 'node:fs/promises';
import { compare, type Prototype } from './compare.ts';
import type { Release } from './parse.ts';

const dir = process.argv[2] ?? 'data';
const prototype: Prototype = JSON.parse(await readFile(new URL('../data/prototype.json', import.meta.url), 'utf8'));
let lines: string;
try {
  lines = await readFile(`${dir}/releases.jsonl`, 'utf8');
} catch {
  console.error(`No ${dir}/releases.jsonl yet. Run the import first.`);
  process.exit(1);
}
const releases: Release[] = lines
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));

const results = compare(prototype, releases);
for (const r of results) {
  console.log(`\n${r.title}${r.versions.length ? ` (Discogs ${r.versions.join(', ')})` : ': NOT IN THE DUMP'}`);
  if (!r.versions.length) continue;
  console.log(`  Confirmed: ${r.confirmed.join(', ') || 'none'}`);
  if (r.notFound.length) console.log(`  Not credited on Discogs: ${r.notFound.join(', ')}`);
  if (r.extra.length) console.log(`  Missing from the prototype: ${r.extra.join(', ')}`);
}
const sum = (f: 'confirmed' | 'notFound') => results.reduce((n, r) => n + r[f].length, 0);
console.log(
  `\n${sum('confirmed')} of ${sum('confirmed') + sum('notFound')} prototype credits confirmed. ${releases.length} releases extracted.`,
);
