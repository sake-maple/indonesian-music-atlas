// The words of the site in English. web/src/lib/indonesian.ts has the same ones in Indonesian.
// The stories have both languages in web/src/lib/stories.ts.
import { dayName, dayTitle, monthOnly } from './day.ts';
import { and, count, monthName, newsTitle } from './words.ts';

const fromTo = (first: number | null, last: number | null) =>
  first ? (first === last ? ` from ${first}` : ` from ${first} to ${last}`) : '';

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
  language: 'Language',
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
    `${name} is on ${records}${fromTo(first, last)}. See each one, and who else is on it.`,
  tapeAlt: (title: string) => `A cassette with “${title}” on its label.`,

  // The title and text of a shared link, in src/pages.ts. The titles are also the ones that the pages set themselves
  routeTitle: (from: string, to: string) => `${from} to ${to}`,
  mapTitle: (name: string) => `${name} on the map`,
  /** Without a month or day in the address, it is the latest month, or today. */
  newsTitle,
  dayTitle,
  cards: {
    connect: 'Pick two names and see the records and people between them.',
    map: 'Every act in Indonesian music at once. Find anyone, and see who they are linked to.',
    stories: 'Short tales of who worked with whom, each with a chart.',
    duplicates: 'Profiles on Discogs that may be one person.',
    news: 'Which records, acts and connections the latest Discogs data brought to the atlas.',
    day: 'Indonesian records that came out on today’s date, in other years.',
    about: 'What the atlas is, where its credits come from, and who made it.',
    built: 'Watch a real route search, round by round, and read which problems were worth solving.',
    route: (from: string, to: string) =>
      `Which records and people connect ${from} and ${to}? The atlas looks for the shortest route.`,
    routeLine: 'Which records are between them?',
    month: (records: string, acts: string) =>
      `${records} and ${acts} joined the atlas. See who they are, and who met for the first time.`,
    monthTop: 'New',
    onDay: (records: string, day: string, years: string) =>
      `${records} in the atlas came out on ${day}${years && ` (${years})`}.`,
    storyTop: 'A story',
    storyLine: 'Who worked with whom',
    onMap: (name: string) => `See who ${name} is linked to, among every act in the atlas.`,
    byNames: (names: string) => `By ${names}`,
    byVarious: 'By various artists',
    record: (by: string, year: number | null) =>
      `${by}${year ? `, ${year}` : ''}. See who did what on it, and where else they turn up.`,
    recordTop: 'Record',
    recorded: (acts: string) => `${acts} recorded it`,
    song: (writers: string, recorded: string) => `Written by ${writers}. ${recorded}. See who, and when.`,
    since: (year: number) => `Since ${year}`,
    songTop: 'Song',
    group: (records: string, studio: boolean, years: string) =>
      `${records}${studio ? ' recorded here' : ''}${years}, and the acts who made them.`,
    decadeTop: 'Decade',
  },
  years: fromTo,

  // A route, and what somebody did on a record as part of a sentence: "sang on"
  route: {
    from: 'From',
    to: 'To',
    type: 'Type a name',
    nobody: 'Nobody by that name in the atlas.',
    swap: 'Swap the two names',
    steps: (n: number) => count(n, 'step'),
    searching: 'Winding the tape…',
    pick: 'Pick two different names to see how they connect.',
    none: 'No route yet',
    noneSkipping: 'Without compilations, these two never meet. Untick “Skip compilations” to look again.',
    noneAtAll: 'Nothing in the atlas links these two.',
    found: (from: string, to: string, steps: string) => `${from} to ${to} in ${steps}`,
    skip: 'Skip compilations, so routes run through people',
    wonder: 'How does this search work?',
  },
  hop: {
    memberOf: 'is or was a member of', // Discogs doesn't say when
    hasMember: 'has or had as a member',
    released: 'released',
    releasedBy: 'released by',
    with: (things: string) => `with ${things} by`,
    performed: 'performed on',
    performedBy: 'with a performance by',
    worked: 'worked on',
    workedBy: 'with work by',
    did: (words: string) => words, // such as "wrote songs"
    played: (instruments: string) => `played ${instruments}`,
    credited: (things: string) => `is credited with ${things}`,
    on: (doings: string) => `${doings} on`,
    andMore: (list: string[]) => `${list.join(', ')} and more`,
    andLast: (list: string[]) => `${list.slice(0, -1).join(', ')}, and ${list.at(-1)}`, // one of them has an "and" of its own
  },

  record: {
    label: 'Label: ',
    recordedAt: 'Recorded at: ',
    see: (n: number) => (n === 1 ? 'See the song' : `See ${n} songs`),
    tags: 'Genres and styles',
    onThis: (medium: string, year: number | null) => `On this ${year ? `${year} ` : ''}${medium}`,
    none: 'Discogs lists no credits for this version.',
    elsewhere: 'Only credited on other versions',
    later: 'Who came in later',
    laterHow: 'Under each year: the people only credited from that edition on.',
    every: 'Every edition',
    format: 'Unknown format',
    here: ' (this one)',
    nobody: 'Nobody new',
    start: 'Where it starts',
    songs: 'Songs',
    song: 'Song',
    sings: 'Sings',
    writes: 'Writes',
    untitled: 'Untitled',
    recorded: 'recorded it',
    empty: 'An empty space means Discogs names nobody for that song.',
  },

  song: {
    since: (year: number) => `On record since ${year}`,
    writtenBy: 'Written by',
    or: ' or ',
    and: ' and ',
    picked: 'Who picked it up, and when',
    pickedHow: 'One dot is one act, in the decade of its oldest record with this song.',
    named: (n: number) => `A record names the writer (${n})`,
    unnamed: (n: number) => `Same title, writer not named (${n})`,
    everyone: 'Everyone who recorded it',
    show: 'Show',
    all: (n: number) => `All ${n}`,
    onlyNamed: (n: number) => `Writer named, ${n}`,
    isNamed: 'Writer named',
    notNamed: 'Writer not named',
    with: ', with ',
    more: (n: number) => count(n, 'more record'),
    moreBy: (writers: string) => `More songs by ${writers}`,
    how: [
      (writers: string) =>
        `Discogs has no list of songs, so the atlas compares titles and writers. A filled dot means that a record by this act names ${writers}. An open dot means that the title is the same, but no writer is named. About one in seven of those may be another song.`,
      () =>
        'Records that name a different writer are left out. The year is that of the oldest record in the atlas, which can be later than the recording.',
    ],
  },
  howMade: 'How this list is made',

  // A decade, genre, style, label or studio
  group: {
    total: (n: number, which: 'undated' | 'studio' | '') =>
      `${count(n, 'record')} in the atlas${which === 'undated' ? ' without a year on Discogs' : which ? (n === 1 ? ' was recorded here' : ' were recorded here') : ''}.`,
    most: (n: number) => `These are the ${n} acts with the most.`,
    thick: 'A thicker cassette has more of them.',
    arc: 'An arc joins two acts that share a record or a person, in any year.',
    dotted: 'A dotted arc joins a band and its member.',
    styles: 'Styles',
    earliest: 'By the earliest year Discogs has for each record. Some may be reissues of older music.',
    studio: "Most records on Discogs don't say where they were recorded, so there may be more.",
    another: 'Pull out another',
    more: 'More acts',
    shelf: (n: number, all: string) => `With the shelf, these are the ${n} acts with the most records, of ${all}.`,
    records: 'Records',
    compilations: 'Compilations',
    first: (n: number, all: string) => `The first ${n} of ${all}.`,
  },

  whole: {
    canvas: 'Map of every act. Find an act by name to read where it is and who it is linked to.',
    tools: 'Move and zoom the map',
    out: 'Zoom out',
    in: 'Zoom in',
    up: 'Move up',
    left: 'Move left',
    down: 'Move down',
    right: 'Move right',
    find: 'Find an act on the map',
    nobody: 'No act by that name.',
    note: 'Only acts with a record of their own are on the map. Find everyone else in the search at the top.',
    example: 'For example God Bless',
    on: 'on the map',
    open: (name: string) => `Open ${name}`,
    alone: 'Nothing links this act to another one yet.',
    connected: (n: string) =>
      `${n} of them connect through the records and people they share. The outer grooves are everyone else. A bigger dot is on more records. Zoom in for more names.`,
    linked: 'Linked to',
    index: 'Index',
    indexHow: (n: number) => `The ${n} acts on the most records, in orange on the map, and the square to look in.`,
    most: (n: number, all: number) => `The ${n} on the most records, of ${all}. `,
    linkedHow: 'They share a record or a person. The map draws only the strongest links.',
  },

  tales: {
    more: 'More stories',
    intro: 'Short tales of who worked with whom, each with a chart of the records and the people on them.',
  },

  date: {
    came: (day: string, years: string[]) =>
      ` in the atlas came out on ${day}${years.length > 1 ? `, from ${years.join(' to ')}` : ''}.`,
    none: 'No record in the atlas has this date.',
    surely: 'Most records on Discogs only have a year, so there were surely more. Full dates are rare before 2000.',
    others: 'Other days',
    today: 'Today',
    order: 'From old to new',
    various: 'Various artists',
    pick: 'Pick a date',
    month: 'Month',
    monthName: monthOnly,
  },

  news: {
    byNew: 'By an act that is new here',
    byKnown: 'By an act that was here already',
    compilations: 'Compilations',
    and: ' and ',
    joined: ' joined the atlas.',
    pairs: (n: number) => count(n, 'pair'),
    share: (n: number) => ` of names ${n === 1 ? 'shares' : 'share'} a record for the first time.`,
    older: 'Most of it isn’t brand new. Somebody has just added it to Discogs.',
    connections: 'New connections',
    acts: 'New acts',
    all: 'All records',
    editions: (n: number) => `${count(n, 'record')} that ${n === 1 ? 'was' : 'were'} already here got another edition.`,
    ages: 'How old the new arrivals are',
    one: 'One cassette is one record, in the decade it came out.',
    upTo: (n: number) => `One cassette is up to ${n} records, in the decade they came out.`,
    recent: (year: number, n: number) => `Came out in ${year - 1} or ${year} (${n})`,
    old: (n: number, undated: number) =>
      `Older, and new here (${n})${undated ? `, or without a year (${undated})` : ''}`,
    connectionsHow: 'Names that had never shared a record in the atlas, until now.',
    before: 'Before',
    noRoute: 'no route',
    now: 'Now',
    both: 'Both have their name on',
    nothing: 'Nothing linked these two before.',
    between: (n: number) => `It used to take ${n === 1 ? 'one name' : `${n} names`} in between.`,
    actsHow: (n: number) => `${count(n, 'act')} with a first record in the atlas, and the year of that record.`,
    showAll: (n: number) => `Show all ${n}`,
    records: (n: number) => count(n, 'new record'),
    others: 'Other months',
    months: 'Months',
    how: [
      'Once a month the atlas reads all of Discogs again and compares it with the data before. A record is new here when it wasn’t there last time. Usually somebody has just added it to Discogs. That says nothing about when it came out.',
      'Noise, goregrind and grindcore are often most of a month, because those scenes put everything on Discogs. So that they don’t hide the rest, they only show under “Show all”. Every count includes them.',
      'Connections leave out compilations and later editions, because people on those often didn’t work together. They do include songwriters, also when somebody else recorded their song. “Before” is the shortest way between two names in the earlier data, through records and bands.',
    ],
  },

  twins: {
    intro:
      'These profiles may be the same person, or just have similar names. The atlas keeps them apart until someone confirms it. If you know, suggest the fix on Discogs, and it will show here after a later monthly update.',
    find: 'Find a name in this list',
    total: (n: number) => `${count(n, 'pair')}. Profiles on the same record come first.`,
    noName: 'No pair with that name.',
    none: 'None right now.',
    and: 'and',
    onDiscogs: 'On Discogs:',
    more: (n: number, all: number) => `Show more (${n} of ${all})`,
  },

  // Pieces of a sentence stand around a link
  aboutPage: {
    title: 'About the atlas',
    intro:
      "Bands share members, singers guest on each other's records, and the same producers and players turn up everywhere. This atlas draws those links for Indonesian music, from 1920s recordings to today: over 13,000 acts on one map.",
    by: ['Made by ', ' as a personal project.'],
    ways: 'Ways in',
    explore: 'Start from an act, decade or genre, and click your way from one to the next.',
    map: 'Every act at once.',
    made: "How it's made",
    credits:
      "The credits come from the data that Discogs publishes every month. An act is in if its Discogs profile says it's Indonesian. If the profile doesn't say, it's in when at least half its releases came out in Indonesia. Foreign acts show up only where they share a record with one of these.",
    site: 'The site is built with TypeScript, Vue, D3, Fastify and PostgreSQL. See how a route is found, and which problems were worth solving.',
    wrong: 'Something wrong or missing?',
    fix: 'The atlas only knows what people have added to Discogs. Fix it there, and it will show here after a later monthly update.',
  },

  builtPage: {
    intro:
      "Every month, Discogs publishes every release it knows, 63 GB of them. This is how that becomes a map of one country's scene, and the problems that were worth solving on the way.",
    way: 'Finding a way between two bands',
    wayHow:
      'How do you get from God Bless to White Shoes And The Couples Company? Connect searches from both ends at once, and the side with fewer open ends always goes next. Every dot is a record or a person that this search found.',
    links: 'links in the atlas',
    read: 'read for this route',
    typical: 'for a typical route, down from 510',
    plain: [
      "It's plain PostgreSQL and one file of TypeScript, without a graph database. ",
      'Read the code',
      ' or ',
      'open this route',
    ],
    oneIn: (n: number) => `One release in every ${n}`,
    oneInHow:
      'The data lists 19.7 million releases, and 37,167 of them belong here. Reading all that XML properly would be slow. So the importer cuts it into records as raw bytes, looks for the artists it wants, and only parses the matches. From disk, the import takes under 5 minutes.',
    dots: (n: number) => `${n} dots, one of them orange`,
    orange: (n: number) => `The orange dot is what the atlas keeps out of every ${n} releases.`,
    late: 'The designer who was 47 years late',
    lateHow:
      'All versions of an album are one record on the map. So the designers of a 2024 reissue looked like part of the 1977 session, and Connect linked musicians who never worked together. Now a late credit carries its own year, and routes avoid it when they can.',
    in1977: 'Chrisye sings, Fariz RM plays drums',
    reissue: 'The reissue',
    in2024: 'Herry Sutresna and Lody Andrian do the graphic design, Bill Skibbe remasters it',
    lateMany: 'About 2,600 links had this problem.',
    who: 'Who counts as Indonesian?',
    whoHow:
      "Discogs has no field for it, and the country of a release isn't enough: foreign records are pressed in Indonesia, and Indonesian ones abroad. A rule decides, so there's no list of thousands of acts to keep up to date.",
    rules: [
      ["The act's profile says it's Indonesian", 'In'],
      ["The profile says it's from somewhere else", 'Out'],
      ["It doesn't say, but at least half its releases came out in Indonesia", 'In'],
    ],
    smooth: '13,167 dots that move smoothly',
    smoothHow: [
      'Redrawing every line each time you move the ',
      'whole map',
      " made it stutter in Firefox. Now the lines are kept as a picture that moves with the map, and they're only redrawn when it stops.",
    ],
    before: ['Before', '231 ms a frame'],
    after: ['After', '24 ms a frame'],
    flow: 'From the data to your screen',
    flowSteps: [
      ['Discogs data', 'Published every month'],
      ['Importer', 'TypeScript on Node, without a build step'],
      ['PostgreSQL', 'New data is built beside the old, then swapped'],
      ['Fastify API', 'Search, routes and records'],
      ['Vue and D3', "The site you're looking at"],
    ],
    github: 'See it on GitHub',
    why: "Why it's built this way",
    numbers: 'The numbers on this page are from December 2026.',
    picture:
      'Dots spread out from both bands, round by round, until both sides reach Superdigi. The route: God Bless, Eet Sjahranie, Superdigi, Fariz RM, Album Vakansi, White Shoes And The Couples Company.',
    round: (n: number, text: string) => `Round ${n}. ${text}`,
    // One for each of ROUNDS in web/src/map/rounds.ts
    rounds: [
      'From God Bless: 47 records and 12 people. Eet Sjahranie, who is or was in the band, is one of them.',
      'From White Shoes: 37 records and 6 people. That side now has fewer open ends, so it goes again.',
      'From White Shoes: 102 people and 23 more records. Album Vakansi has led to Fariz RM.',
      'From God Bless: 658 records and 45 people. Eet Sjahranie has led to Superdigi.',
      'From White Shoes: Fariz RM leads to Superdigi too. The two sides meet, and that is the route.',
    ],
    nothing: 'Two ends, and nothing read yet.',
    restart: 'Start again',
    next: 'Next round',
    pause: 'Pause',
    play: 'Play it all',
  },
};
export type Words = typeof english;
