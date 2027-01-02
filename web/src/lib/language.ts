// Which language an address is in, and whether its page is there in that language. src/pages.ts uses these too.
import { english, type Words } from './english.ts';
import { indonesian } from './indonesian.ts';

export type Language = Words['lang'];
export const WORDS: Record<Language, Words> = { en: english, id: indonesian };

/** /id/artist/7 is /artist/7 in Indonesian, and /id the opening page. */
export const split = (address: string): { lang: Language; path: string } =>
  /^\/id(\/|$)/.test(address) ? { lang: 'id', path: address.slice(3) || '/' } : { lang: 'en', path: address };
export const translate = (path: string, lang: Language) => (lang === 'en' ? path : `/id${path === '/' ? '' : path}`);

/** The pages that are in Indonesian, '' being the opening page. The others keep their English words for now, and say so. */
const TRANSLATED = ['', 'artist'];
export const wordsOf = (page: string, lang: Language) => WORDS[TRANSLATED.includes(page) ? lang : 'en'];
