// The words of the site in English. web/src/lib/indonesian.ts has the same ones in Indonesian.
// Only for what every page shares and the pages in TRANSLATED, in language.ts. The others still have their words in their own files.
import { dayName } from './day.ts';
import { and, count, monthName } from './words.ts';

export const english = {
  lang: 'en' as 'en' | 'id',
  // Numbers, dates and lists
  number: (n: number) => n.toLocaleString('en'),
  records: (n: number) => count(n, 'record'),
  acts: (n: number) => count(n, 'act'),
  day: dayName,
  month: monthName,
  decade: (year: number) => `${year}s`,
  noYear: 'No year',
  noYearShort: 'No year', // on a small label
  and,
  or: (list: string[]) => list.join(' or '),
  more: (list: string[], n: number) => `${list.join(', ')} and ${n} more`,

  // Header, footer and what every page can show
  other: 'Bahasa Indonesia', // the language to change to, in that language
  onlyEnglish: '',
  main: 'Main',
  explore: 'Explore',
  connect: 'Connect',
  stories: 'Stories',
  map: 'Whole map',
  find: 'Find a band, record or person',
  findAll: 'Find a band, record, person, label, studio or style',
  nothing: 'Nothing by that name in the atlas.',
  searchDown: "Search isn't answering.",
  again: 'Try again',
  surprise: 'Surprise me',
  surpriseMore: 'Open a random act, record or song',
  opening: 'Loading the atlas…',
  loading: 'Loading…',
  missing: 'That is not in the atlas.',
  missingWhy: 'The link may be old or mistyped. Search for a name above, or ',
  missingStart: 'start from the opening page',
  broken: "This side won't play",
  down: 'The atlas is not responding. Try again in a moment.',
  source: 'Credits come from ',
  sourceMore: ', plus a few unverified ones added by hand. Not complete. ',
  duplicates: 'Possible duplicates',
  newThisMonth: 'New this month',
  onThisDay: 'On this day',
  about: 'About',
  built: 'How it was built',
  notDiscogs: 'Not affiliated with, sponsored or endorsed by Discogs.',

  // Search results
  kinds: {} as Record<string, string>, // the API has them in English
  spelling: (name: string) => `also “${name}”`,
  by: (names: string) => `by ${names}`,

  // Opening page
  readStory: 'Read the story',
  connectTwo: 'Connect two acts',
  what: 'See who played on whose record, who was in which band, and how one act leads to another.',
  joined: (month: string) => `joined the atlas in ${month}`,
  recent: (n: string, year: number) => `Only ${n} came out in ${year - 1} or ${year}.`,
  seeNew: 'See what’s new',
  cameOut: 'came out',
  on: 'on',
  seeDay: 'See the day',
  decades: 'Pull out a decade',
  decadesHow: 'The fuller the left reel, the more records.',
  byDecade: 'Records by decade',
  yearUnknown: 'Year unknown',
  songs: 'The most recorded songs',
  songsHow: 'The longer the tape, the more acts recorded it.',
  actsWord: 'acts',
  genres: 'Genres',
  byGenre: 'Browse by genre',
  starts: 'Start with an act',
  startsHow: 'For each decade, the acts on the most compilations.',

  // A story's chart
  chart: 'Who is credited on which record',
  chartKey: ['One tape, one person.', 'A dot is a credit.'],
  as: (name: string) => `as ${name}`,
  creditedAs: (name: string) => `credited as ${name}`,
  edition: ['from the ', ' edition'], // around the year
  unverified: 'Unverified',
  said: 'What each person did',
  noYearInside: 'no year',
  orange: 'An orange year is the first edition on Discogs that credits them.',
  bands: 'Who was in which band',
  bandsNote: "Only the people in this story. Discogs doesn't say when they were members.",

  // An act
  memberOf: 'Current or past member of',
  members: 'Members, current and past:',
  alias: 'Also known as',
  profiles: 'Also credited as',
  startHere: 'Start route here',
  endHere: 'End route here',
  onMap: 'Show on the map',
  listen: 'Listen',
  searchOn: (site: string) => `Search on ${site}`,
  duplicate: 'Possible duplicate',
  of: 'of',
  reason: (text: string) => text,
  fix: 'How to fix it',
  discogs: 'Open on Discogs',
  showing: (some: number, all: string) => `${some} of ${all}`,
  only: 'Show only',
  parts: { main: 'Main artist', track: 'Track artist', credit: 'Credited' },
  fromEdition: (year: number) => `From the ${year} edition`,
  duplicateOf: 'Possible duplicate of',

  // What somebody did on a record
  thing: (role: string) => role, // such as "backing vocals"
  mainArtist: 'main artist',
  trackArtist: 'track artist',
  noRole: 'role unknown',
  severalTracks: 'several tracks',
  track: (position: string | null) => `track ${position}`,

  // A shared link, in src/pages.ts
  site: 'A map of how Indonesian bands, records and people connect.',
  actCard: (name: string, records: string, first: number | null, last: number | null) =>
    `${name} is on ${records}${first ? (first === last ? ` from ${first}` : ` from ${first} to ${last}`) : ''}. See each one, and who else is on it.`,
  tapeAlt: (title: string) => `A cassette with “${title}” on its label.`,
};
export type Words = typeof english;
