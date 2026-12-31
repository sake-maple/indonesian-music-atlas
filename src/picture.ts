// The picture of a shared link: a cassette with the name of the page on its label.
import { join } from 'node:path';
import type { ResvgRenderOptions } from '@resvg/resvg-js';

export interface Cassette {
  colour: keyof typeof COLOURS;
  top: string; // small, above the title
  title: string;
  line: string; // between the reels
}
/** The site's own: see style.css. */
const COLOURS = { orange: '#ff5b14', green: '#00735c', indigo: '#1c1358' };
const INK = '#1c1358';

/** Whether the fonts have every letter. They have none for Chinese, Japanese or Arabic, and a picture with gaps is worse than none. */
export const drawable = (text: string) =>
  !/[^\p{Script=Latin}\p{Script=Cyrillic}\p{N}\p{P}\p{S}\p{Z}\p{M}]/u.test(text);

/** Static versions of web/src/fonts, because the renderer can't read those: title is Extra Condensed 900, text is 700. */
const font: NonNullable<ResvgRenderOptions['font']> = {
  fontFiles: ['title', 'text'].map((name) => join(process.cwd(), `src/fonts/${name}.ttf`)),
  loadSystemFonts: false,
  defaultFontFamily: 'Atlas Text',
};
const escape = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text);
const text = (family: string, x: number, y: number, size: number, fill: string, words: string, more = '') =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" fill="${fill}" ${more}>${escape(words)}</text>`;

/** A hub with six teeth, and the tape wound around it. */
const reel = (x: number, wound: number) =>
  `<circle cx="${x}" cy="462" r="${wound}" fill="#0d0830" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><circle cx="${x}" cy="462" r="38" fill="#fff"/>` +
  [0, 60, 120, 180, 240, 300]
    .map(
      (a) =>
        `<path d="M${x} 462L${x - 10} 424A38 38 0 0 1 ${x + 10} 424Z" fill="${INK}" transform="rotate(${a} ${x} 462)"/>`,
    )
    .join('') +
  `<circle cx="${x}" cy="462" r="12" fill="${INK}"/>`;

export async function picture(tape: Cassette): Promise<Buffer> {
  const { Resvg } = await import('@resvg/resvg-js'); // only when there is something to draw: most answers are pages
  /** The width of these words at size 100. */
  const width = (words: string, family = 'Atlas Title') =>
    new Resvg(`<svg xmlns="http://www.w3.org/2000/svg">${text(family, 0, 0, 100, INK, words)}</svg>`, {
      font,
    }).getBBox()?.width ?? 0;
  const words = cut(tape.title.trim(), 110).split(/\s+/),
    widths = words.map((word) => width(word)),
    space = 21;
  /** The title in lines of at most this wide, at size 100. */
  const lines = (most: number) => {
    const found: string[] = [];
    let used = Infinity;
    words.forEach((word, i) => {
      if (used + space + widths[i]! > most) {
        found.push(word);
        used = widths[i]!;
      } else {
        found[found.length - 1] += ` ${word}`;
        used += space + widths[i]!;
      }
    });
    return found;
  };
  // As big as fits on the label: 940 wide and 200 high.
  let size = 190;
  while (size > 14 && (Math.max(...widths) * size > 94_000 || lines(94_000 / size).length * size * 0.92 > 200))
    size -= 4;
  const title = lines(94_000 / size),
    first = 254 - (title.length * size * 0.92) / 2 + size * 0.72, // the line that the first letters stand on
    line = cut(tape.line, 60),
    small = Math.min(38, 56_000 / width(line, 'Atlas Text'));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#ffb3cf"/>
    <rect x="50" y="36" width="1100" height="558" rx="34" fill="${COLOURS[tape.colour]}"/>
    <path d="M250 594l28-50h644l28 50Z" fill="#000" fill-opacity=".16"/>
    <rect x="96" y="76" width="1008" height="292" rx="12" fill="#fff"/>
    ${text('Atlas Title', 130, 136, 46, '#b93600', tape.top)}
    ${text('Atlas Title', 1070, 136, 46, INK, 'Indonesian Music Atlas', 'text-anchor="end"')}
    ${title.map((part, i) => text('Atlas Title', 130, first + i * size * 0.92, size, INK, part)).join('')}
    ${reel(196, 78)}${reel(1004, 62)}
    <rect x="300" y="414" width="600" height="96" rx="12" fill="#fff"/>
    ${text('Atlas Text', 600, 462 + small * 0.35, small, INK, line, 'text-anchor="middle"')}
  </svg>`;
  return new Resvg(svg, { font }).render().asPng();
}
