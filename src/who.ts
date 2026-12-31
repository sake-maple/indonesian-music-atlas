// Decides which acts are Indonesian, so no list has to be kept by hand. A mistake is fixed on Discogs, not here.
import { scan, type ScanOptions } from './extract.ts';

/** Discogs profiles that stand for nobody in particular. Real acts with such a name have a number: "Anonymous (3)". Keep in step with db/load.sql. */
const PLACEHOLDER = /^(various|unknown artist|no artist|traditional|anonymous)$/i;
const CITY =
  'Jakarta|Bandung|Surabaya|Yogyakarta|Jogjakarta|Jogja|Malang|Semarang|Medan|Bali|Denpasar|Bogor|Bekasi|Depok|Tangerang|Solo|Surakarta|Makassar|Padang|Palembang|Java|Sumatra|Borneo|Kalimantan|Sulawesi|Samarinda|Balikpapan|Lampung|Batam|Aceh|Cirebon';
const OTHER =
  'American|Dutch|British|English(?!:)|German|French|Belgian|Italian|Spanish|Swedish|Danish|Norwegian|Finnish|Japanese|Korean|Chinese|Taiwanese|Hong Kong|Malaysian|Singaporean|Singapore|Filipino|Philippine|Thai|Australian|Canadian|Brazilian|Russian|Polish|Czech|Indian|Irish|Scottish|Swiss|Austrian|Mexican|Turkish|Greek|Hungarian|Vietnamese|New Zealand|Portuguese|Ukrainian|Israeli|Iranian|Jamaican|Cuban|Argentin\\w+|Chilean';
const PLACE =
  'USA|U\\.S\\.A|United States|UK|England|Germany|Netherlands|Holland|France|Belgium|Italy|Spain|Sweden|Denmark|Norway|Finland|Japan|Korea|China|Taiwan|Malaysia|Singapore|Philippines|Thailand|Australia|Canada|Brazil|Russia|Poland|California|New York|London';
const PLAIN = /\bis (an? )?Indonesian\b|(based in|from)\b[^.]{0,30}\bIndonesia\b/;
const YES = [
  /\bIndonesian\b(?!\s+(descent|origin|roots|parents|born))(?!-)/,
  new RegExp(`\\b(from|based in|out of|formed in|band in|in)\\b[^.]{0,40}\\b(Indonesia|${CITY})\\b`),
  new RegExp(`^[^.]{0,60}\\b(${CITY})\\b[^.]{0,20}Indonesia`),
];
const NO = [new RegExp(`\\b(${OTHER})\\b`), new RegExp(`\\b(from|based in|formed in)\\b[^.]{0,40}\\b(${PLACE})\\b`)];
// A birthplace in Indonesia, but not "born and raised in Jakarta" or "born as Sri, a singer from Aceh".
const BORN = new RegExp(
  `\\bborn\\b(?! as\\b| and raised)[^.;)]{0,80}?\\b(Indonesia|${CITY})\\b(,? (Java|Indonesia|Dutch East Indies))*`,
  'gi',
);
const ABROAD = new RegExp(`\\b(${OTHER}|${PLACE})\\b`);

/** What a profile says: 1 is Indonesian, -1 is foreign, 0 is neither. A birthplace proves nothing when the profile also mentions another country, because many Dutch musicians were born in Bandung. */
export function says(profile: string): 1 | 0 | -1 {
  const text = profile.replace(/\s+/g, ' ').trim(),
    verdict = start(text);
  if (verdict < 1) return verdict;
  const rest = text
    .replace(BORN, 'born')
    .replace(/\[\/?\w[^\]]*\]/g, '')
    .replaceAll('Dutch East Indies', '');
  return !ABROAD.test(rest) || start(rest) === 1 ? 1 : 0;
}

/** What the first sentence or so says. */
function start(profile: string): 1 | 0 | -1 {
  const p = profile
    .slice(0, 400)
    .replace(/\[\/?\w[^\]]*\]/g, '')
    .slice(0, 160);
  const first = (list: RegExp[]) => list.map((r) => r.exec(p)).find(Boolean)?.index ?? -1;
  const yes = first(YES),
    no = first(NO);
  if (PLAIN.test(p) && !/\bborn\b/.test(p)) return 1;
  if (no >= 0 && !(yes >= 0 && yes < no)) return -1;
  if (yes >= 0 && no >= 0 && /\b(born|roots)\b[^.]{0,40}\bIndonesia/.test(p)) return -1;
  return yes >= 0 ? 1 : 0;
}

const ID = Buffer.from('<id>'),
  ARTISTS = Buffer.from('<artists>'),
  END = Buffer.from('</artists>');
/** The IDs in the next <artists> list, without parsing any XML. A release's own artists come first, then those of its tracks. */
function artistIds(xml: Buffer, at = 0): { ids: number[]; end: number } | undefined {
  const from = xml.indexOf(ARTISTS, at),
    end = from < 0 ? -1 : xml.indexOf(END, from),
    ids: number[] = [];
  if (end < 0) return undefined;
  for (let i = xml.indexOf(ID, from); i !== -1 && i < end; i = xml.indexOf(ID, i + 4)) {
    let id = 0;
    for (let j = i + 4; xml[j]! >= 48 && xml[j]! <= 57; j++) id = id * 10 + xml[j]! - 48;
    ids.push(id);
  }
  return { ids, end };
}

const MAX = 1 << 26; // three times the highest artist ID in 2026
const HERE = Buffer.from('<country>Indonesia</country>'),
  MENTION = Buffer.from('ndonesia');

export interface Chosen {
  acts: Set<number>;
  /** Whether a release belongs in the atlas: it is by one of the acts, in any country, or it is a compilation of them. */
  keep: (xml: Buffer) => boolean;
}

/** Reads both dumps once. An act's profile decides. If it doesn't say, at least half of the act's releases must be from Indonesia. */
export async function chooseActs(releases: ScanOptions, artists: ScanOptions): Promise<Chosen> {
  const all = new Uint32Array(MAX),
    here = new Uint32Array(MAX);
  await scan(
    'release',
    releases,
    () => 0,
    (xml) => {
      const local = xml.includes(HERE);
      for (const id of artistIds(xml)?.ids ?? []) {
        if (id >= MAX) throw new Error(`Artist ID ${id} is too high. Raise MAX in src/who.ts.`);
        all[id]!++;
        if (local) here[id]!++;
      }
    },
  );
  const acts = new Set<number>(),
    nobody = new Set<number>([0, 194]); // no profile, and "Various", which is not in the artists dump
  await scan(
    'artist',
    artists,
    () => acts.size,
    (xml) => {
      const at = xml.indexOf(ID) + 4,
        id = parseInt(xml.toString('latin1', at, at + 12), 10),
        share = here[id]! / (all[id]! || 1);
      if (PLACEHOLDER.test(/<name>([^<]*)/.exec(xml.toString('latin1', at, at + 60))?.[1] ?? '')) {
        nobody.add(id);
        return;
      }
      if (share < 0.3 && !xml.includes(MENTION)) return; // a word like "Solo" is no proof by itself
      const text = xml.toString('utf8');
      const verdict = says((/<profile>([\s\S]*?)<\/profile>/.exec(text)?.[1] ?? '').replace(/&#13;/g, ' '));
      if (verdict > 0 || (!verdict && share >= 0.5)) acts.add(id);
    },
  );
  const keep = (xml: Buffer) => {
    let list = artistIds(xml);
    if (!list) return false;
    if (list.ids.some((id) => acts.has(id))) return true;
    if (!list.ids.every((id) => nobody.has(id))) return false;
    // A compilation. Track artists without a release of their own prove nothing, except abroad.
    const on = new Set<number>();
    while ((list = artistIds(xml, list.end))) for (const id of list.ids) if (!nobody.has(id)) on.add(id);
    const ours = [...on].filter((id) => acts.has(id)).length,
      known = [...on].filter((id) => all[id]).length;
    return ours > 0 && ours >= (xml.includes(HERE) ? known : on.size) / 2;
  };
  return { acts, keep };
}
