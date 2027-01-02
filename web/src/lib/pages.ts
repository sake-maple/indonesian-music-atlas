// The kinds of pages there are, and which kind an address is. The functions on Vercel use this too.
import { split, translate } from './language.ts';

export const PAGES = [
  '',
  'route',
  'artist',
  'release',
  'song',
  'map',
  'era',
  'genre',
  'style',
  'label',
  'studio',
  'duplicates',
  'new',
  'on-this-day',
  'about',
  'contact',
  'how-it-was-built',
  'stories',
  'story',
];

/** /id/artist/7 is of the kind /id/artist/[id]: statistics about pages are only useful for all artists together. */
export function kindOf(address: string): string {
  const { lang, path } = split(address),
    [, page = '', ...rest] = path.split('/');
  if (!PAGES.includes(page)) return 'unknown';
  return translate(['', page, ...rest.map((part) => (part === 'all' ? part : '[id]'))].join('/'), lang);
}
