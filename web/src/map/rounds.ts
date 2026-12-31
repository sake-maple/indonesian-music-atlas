// One real search of Connect, played back on "How it was built": God Bless to White Shoes And The Couples Company, without compilations.
// Written down once from the data of December 2026, by counting what findRoute in src/route.ts read and found. It doesn't change with the data.

export interface Round {
  end: 0 | 1; // whose turn it was: God Bless or White Shoes
  read: number; // links read
  people: number; // new people and bands
  records: number; // new records
  area: [number, number]; // where its dots go, from God Bless at 0 to White Shoes at 1
  text: string;
}
export const ROUNDS: Round[] = [
  {
    end: 0,
    read: 59,
    people: 12,
    records: 47,
    area: [0.13, 0.24],
    text: 'From God Bless: 47 records and 12 people. Eet Sjahranie, who is or was in the band, is one of them.',
  },
  {
    end: 1,
    read: 43,
    people: 6,
    records: 37,
    area: [0.81, 0.88],
    text: 'From White Shoes: 37 records and 6 people. That side now has fewer open ends, so it goes again.',
  },
  {
    end: 1,
    read: 631,
    people: 102,
    records: 23,
    area: [0.64, 0.75],
    text: 'From White Shoes: 102 people and 23 more records. Album Vakansi has led to Fariz RM.',
  },
  {
    end: 0,
    read: 944,
    people: 45,
    records: 658,
    area: [0.31, 0.57],
    text: 'From God Bless: 658 records and 45 people. Eet Sjahranie has led to Superdigi.',
  },
  {
    end: 1,
    read: 1758,
    people: 141,
    records: 739,
    area: [0.43, 0.61],
    text: 'From White Shoes: Fariz RM leads to Superdigi too. The two sides meet, and that is the route.',
  },
];
export const LINKS_READ = ROUNDS.reduce((sum, r) => sum + r.read, 0);

export interface Stop {
  name: string[]; // one or two lines
  along: number; // from God Bless at 0 to White Shoes at 1
  across: number;
  round: number; // the round that found it. 0: it was there from the start
  end: 0 | 1; // the side that found it first
  right: boolean; // on a phone the name is right or left of its dot
  below: boolean; // and on a wide screen below or above it, where the line doesn't run
}
const stop = (
  name: string[],
  along: number,
  across: number,
  round: number,
  end: 0 | 1,
  right: boolean,
  below: boolean,
): Stop => ({ name, along, across, round, end, right, below });
export const STOPS: Stop[] = [
  stop(['God Bless'], 0.04, 0.45, 0, 0, true, true),
  stop(['Eet Sjahranie'], 0.19, 0.56, 1, 0, true, true),
  stop(['Superdigi'], 0.5, 0.32, 4, 0, false, false),
  stop(['Fariz RM'], 0.695, 0.6, 3, 1, true, true),
  stop(['Album Vakansi'], 0.845, 0.42, 2, 1, false, true),
  stop(['White Shoes And', 'The Couples Company'], 0.96, 0.3, 0, 1, true, false),
];

/** Turns a place on the way into pixels: from top to bottom on a phone, and from left to right when there is room. */
export const placer = (width: number, height: number, wide: boolean) => (along: number, across: number) =>
  wide
    ? { x: 30 + along * (width - 60), y: 20 + across * (height - 40) }
    : { x: 10 + across * (width - 20), y: 16 + along * (height - 32) };

/** A dot for everything a round found. Where a dot is inside its area means nothing, but it is the same every time. */
export function dots(place: ReturnType<typeof placer>) {
  let seed = 77;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return ROUNDS.map(({ people, records, area: [from, to] }) =>
    Array.from({ length: people + records }, () => place(from + random() * (to - from), random())),
  );
}
