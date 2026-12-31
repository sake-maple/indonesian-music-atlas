// Stories written by hand. A link is [text](a<artist ID>) or [text](r<release ID>), with Discogs' IDs,
// and its chart shows exactly what it links to. A name that leaves the atlas stays as plain text.
// Someone credited under another name is linked by the known one, and the text says so: "[Chrisye](a1797393), credited as Christian Rahadi".
// The chart finds such credits by itself, through Discogs' aliases.
// A chart has room for about 5 to 8 records. The first story is also on the opening page.
export interface Story {
  slug: string;
  title: string;
  summary: string;
  text: string[];
}

export const stories: Story[] = [
  {
    slug: 'the-storm-that-came-back',
    title: 'The storm that came back',
    summary: 'A film score from 1977, and the people who kept returning to it.',
    text: [
      'In 1977, two albums came out with some of the same people on them. On [Guruh Gipsy](r38574258), [Keenan Nasution](a1797399) played drums, [Berlian Hutauruk](a2813311) sang backing vocals, and [Eros Djarot](a2813313) was executive producer. [Chrisye](a1797393), credited as Christian Rahadi, sang and played bass.',
      'The other was [Badai Pasti Berlalu](r17374660), “the storm will surely pass”, with songs from the film of the same name. This time Eros Djarot directed the music, Chrisye and Berlian Hutauruk were the singers, and [Fariz RM](a3675544) played drums. Thirty years later, Rolling Stone Indonesia ranked it the best Indonesian album of all time.',
      'Chrisye recorded it again [in 1999](r16311756), with [Erwin Gutawa](a3540903) arranging. In 2007 the film was remade [with a new soundtrack](r27396153), and [Glenn Fredly](a3702042) and [Ari Lasso](a2368940) were among the singers.',
      'One of the people who recorded and mixed that soundtrack was [Fay Ismail](a2099658). Two years earlier, Fay had engineered [Centralismo](r5224981), by the Jakarta band [Sore](a3609750).',
    ],
  },
  {
    slug: 'the-name-in-the-small-print',
    title: 'The name in the small print',
    summary: 'You may know the songs. One man’s name is on records by more than 150 acts.',
    text: [
      '[Aloysius Riyanto](a2838298), usually credited as A. Riyanto, has writing credits on records by more than 150 other acts in this atlas.',
      'The earliest dated one is from 1966: [Pulau Seribu](r35043068), by [Tetty Kadi](a2902709) with [Zaenal Combo](a2325450), a band he was a member of himself.',
      'In the 1970s he was in [Favourite’s Group](a3161412). On their [Vol. 2](r10644583), from 1973, he is both a performer and a songwriter.',
      'He died in 1994, but singers kept coming back to his songs. [Once](a4813764), listed here as Elfonda Mekel, recorded one for [his 2012 album](r8380043), and [a 2018 concert album](r12361205) by [Siti Nurhaliza](a1977669) and [Hetty Koes Endang](a4176431) has more.',
    ],
  },
  {
    slug: 'two-fathers-two-sons',
    title: 'Two fathers, two sons',
    summary: 'Two jazz families, on one record in 1974 and another in 2011.',
    text: [
      'In 1974, the pianist [Bubi Chen](a552935) released [Kau Dan Aku](r8752895). [Jack Lesmana](a661447) played guitar and [Benny Likumahuwa](a2588386) played bass. One of the writing credits went to Jack’s son [Indra](a1904322), who was born in 1966.',
      'By 1977 Indra was playing piano on his father’s [Jawaban Api Asmara](r5957475). Later the two led [a quartet](a7636700) together and recorded [Children Of Fantasy](r28168006). Indra went on to join [Krakatau](a4176190).',
      'In 2011, Indra’s trio [LLW](a3537271) released [Love Life Wisdom](r4810773). On bass was [Barry Likumahuwa](a3069278), Benny’s son.',
    ],
  },
];

/** A paragraph as plain text and links, in order. */
export const parts = (text: string) =>
  text
    .split(/(\[[^\]]+\]\([ar]\d+\))/)
    .filter(Boolean)
    .map((part) => {
      const [, words, type, id] = part.match(/^\[(.+)\]\(([ar])(\d+)\)$/) ?? [];
      return { text: words ?? part, type: type === 'r' ? 'release' : 'artist', id: Number(id ?? 0) };
    });
/** What the chart shows, such as a1797393 and r38574258. */
export const keys = (story: Story) => [
  ...new Set(
    story.text
      .flatMap(parts)
      .filter((p) => p.id)
      .map((p) => `${p.type[0]}${p.id}`),
  ),
];
