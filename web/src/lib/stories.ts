// Stories written by hand. A link is [text](a<artist ID>) or [text](r<release ID>), with Discogs' IDs,
// and its chart shows exactly what it links to. A name that leaves the atlas stays as plain text.
// Someone credited under another name is linked by the known one, and the text says so: "[Chrisye](a1797393), credited as Christian Rahadi".
// The chart finds such credits by itself, through Discogs' aliases.
// Every story is there in English and in Indonesian, and a test checks that both have the same links.
// A chart has room for about 5 to 8 records. The first story is also on the opening page.
export interface Story {
  slug: string;
  title: string;
  summary: string;
  text: string[];
  /** In Indonesian, with the same links. */
  id: { title: string; summary: string; text: string[] };
  song?: string; // the ID of the song it is about, for a link to everyone who recorded it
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
    id: {
      title: 'Badai yang datang lagi',
      summary: 'Musik film tahun 1977, dan orang-orang yang terus kembali ke sana.',
      text: [
        'Pada 1977, dua album terbit dengan beberapa nama yang sama. Di [Guruh Gipsy](r38574258), [Keenan Nasution](a1797399) bermain drum, [Berlian Hutauruk](a2813311) mengisi vokal latar, dan [Eros Djarot](a2813313) menjadi produser eksekutif. [Chrisye](a1797393), yang tercantum sebagai Christian Rahadi, bernyanyi dan bermain bas.',
        'Album satunya lagi adalah [Badai Pasti Berlalu](r17374660), berisi lagu-lagu dari film berjudul sama. Kali ini Eros Djarot menjadi pengarah musik, Chrisye dan Berlian Hutauruk bernyanyi, dan [Fariz RM](a3675544) bermain drum. Tiga puluh tahun kemudian, Rolling Stone Indonesia menempatkannya sebagai album Indonesia terbaik sepanjang masa.',
        'Chrisye merekamnya lagi [pada 1999](r16311756), dengan aransemen dari [Erwin Gutawa](a3540903). Pada 2007 filmnya dibuat ulang [dengan musik film yang baru](r27396153), dan [Glenn Fredly](a3702042) serta [Ari Lasso](a2368940) ikut bernyanyi.',
        'Salah satu yang merekam dan mengerjakan mixing untuk musik film itu adalah [Fay Ismail](a2099658). Dua tahun sebelumnya, Fay menjadi teknisi rekaman untuk [Centralismo](r5224981), album band Jakarta [Sore](a3609750).',
      ],
    },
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
    id: {
      title: 'Nama di tulisan kecil',
      summary: 'Lagu-lagunya mungkin sudah akrab di telinga. Nama satu orang ini ada di rilisan lebih dari 150 musisi.',
      text: [
        '[Aloysius Riyanto](a2838298), yang biasanya tercantum sebagai A. Riyanto, mendapat kredit penulis di rilisan lebih dari 150 musisi lain di atlas ini.',
        'Yang paling awal dan punya tahun berasal dari 1966: [Pulau Seribu](r35043068), dari [Tetty Kadi](a2902709) bersama [Zaenal Combo](a2325450), band yang juga pernah ia perkuat.',
        'Pada 1970-an ia ada di [Favourite’s Group](a3161412). Di [Vol. 2](r10644583) dari tahun 1973, ia tampil sekaligus menulis lagu.',
        'Ia meninggal pada 1994, tetapi para penyanyi terus kembali ke lagu-lagunya. [Once](a4813764), yang di sini tercatat sebagai Elfonda Mekel, merekam salah satunya untuk [albumnya tahun 2012](r8380043), dan masih ada lagi di [album konser tahun 2018](r12361205) dari [Siti Nurhaliza](a1977669) dan [Hetty Koes Endang](a4176431).',
      ],
    },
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
    id: {
      title: 'Dua ayah, dua anak',
      summary: 'Dua keluarga jazz, di satu rilisan tahun 1974 dan satu lagi tahun 2011.',
      text: [
        'Pada 1974, pianis [Bubi Chen](a552935) merilis [Kau Dan Aku](r8752895). [Jack Lesmana](a661447) bermain gitar dan [Benny Likumahuwa](a2588386) bermain bas. Salah satu kredit penulis lagunya untuk anak Jack, [Indra](a1904322), yang lahir pada 1966.',
        'Pada 1977 Indra sudah bermain piano di album ayahnya, [Jawaban Api Asmara](r5957475). Kemudian keduanya memimpin [sebuah kuartet](a7636700) bersama dan merekam [Children Of Fantasy](r28168006). Setelah itu Indra bergabung dengan [Krakatau](a4176190).',
        'Pada 2011, trio Indra, [LLW](a3537271), merilis [Love Life Wisdom](r4810773). Yang bermain bas adalah [Barry Likumahuwa](a3069278), anak Benny.',
      ],
    },
  },
  {
    slug: 'not-a-traditional-song',
    title: 'Not a traditional song',
    summary: 'In 1958, a Dutch record listed “Bengawan Solo” as traditional. Its writer was very much alive.',
    text: [
      '[Gesang](a2279221) wrote “Bengawan Solo” in 1940, about the river of his home town, Surakarta. In 1958, [Oslan Husein](a3660278) sang it on [a record](r21581395) in Indonesia. That year it was also on [a Dutch record](r9315114) by [George de Fretes](a962964), which listed it as traditional.',
      'In 1970, [Ivo Nilakreshna](a2949157) sang it on [Keronchong Gems](r5725904). This time Gesang was named as the writer, and De Fretes was too, for another song.',
      'Japanese soldiers had liked the song during the war, and it became popular in Japan. [Detty Kurnia](a224508) sang it on [Dari Sunda](r3705709), released there in 1991 and produced by [Makoto Kubota](a218418). On [a Japanese album](r7385380) from 1994, with [Waldjinah](a1658695), Gesang sings it himself, in his seventies.',
      'The song kept changing. [Widya](a7831441) recorded it for [Bossanova Jawa](r22396819) in 2000. Gesang died in 2010, and a year later [Addie MS](a4998662) conducted it with [an orchestra from Prague](a327448), on [The Sounds Of Indonesia](r35045777).',
    ],
    id: {
      title: 'Bukan lagu tradisional',
      summary:
        'Pada 1958, sebuah rilisan Belanda mencatat “Bengawan Solo” sebagai lagu tradisional. Padahal penulisnya masih hidup.',
      text: [
        '[Gesang](a2279221) menulis “Bengawan Solo” pada 1940, tentang sungai di kota kelahirannya, Surakarta. Pada 1958, [Oslan Husein](a3660278) menyanyikannya di [sebuah rilisan](r21581395) di Indonesia. Tahun itu lagunya juga ada di [rilisan Belanda](r9315114) dari [George de Fretes](a962964), yang mencatatnya sebagai lagu tradisional.',
        'Pada 1970, [Ivo Nilakreshna](a2949157) menyanyikannya di [Keronchong Gems](r5725904). Kali ini Gesang disebut sebagai penulisnya, dan De Fretes juga, untuk lagu lain.',
        'Tentara Jepang menyukai lagu ini semasa perang, dan lagunya menjadi populer di Jepang. [Detty Kurnia](a224508) menyanyikannya di [Dari Sunda](r3705709), yang terbit di sana pada 1991 dengan produser [Makoto Kubota](a218418). Di [sebuah album Jepang](r7385380) dari 1994, bersama [Waldjinah](a1658695), Gesang menyanyikannya sendiri, di usia tujuh puluhan.',
        'Lagunya terus berubah. [Widya](a7831441) merekamnya untuk [Bossanova Jawa](r22396819) pada 2000. Gesang meninggal pada 2010, dan setahun kemudian [Addie MS](a4998662) memimpin [orkestra dari Praha](a327448) membawakannya di [The Sounds Of Indonesia](r35045777).',
      ],
    },
    song: 'bengawansolo-2279221',
  },
  {
    slug: 'thirty-seven-years-later',
    title: 'Thirty-seven years later',
    summary: 'In 1981, Candra Darusman and Fariz RM made a song together. In 2018 they did it again.',
    text: [
      'In 1980, [Candra Darusman](a4389610) was in the band [Chaseiro](a2476980). He sang and played keyboards on their album [Pemuda](r6725224), “youth”. [Benny Likumahuwa](a2588386) is credited with the drums on one track.',
      'In 1981, Candra made an album of his own, [Indahnya Sepi](r9806146). [Tito Soemarsono](a4143687) played bass, and together they wrote “Kau”. That year Candra was also on [Panggung Perak](r9223395), by [Fariz RM](a3675544). He sang and played electric piano on one song, “Dunia Di Batas Senja”, and [Erwin Gutawa](a3540903) played bass on it.',
      'Candra and Erwin were both in [Karimata](a5244054) too, and on [Pasti](r13324419), from 1987.',
      'In 2018 came [Detik Waktu](r11716555), an album of Candra’s songs with many other musicians. [Glenn Fredly](a3702042) sang “Kau”, [White Shoes And The Couples Company](a1175876) were on “Indahnya Sepi”, and Erwin directed two songs with an orchestra. For “Dunia Di Batas Senja”, Candra and Fariz were together again. This time the bass player was [Barry Likumahuwa](a3069278), Benny’s son.',
    ],
    id: {
      title: 'Tiga puluh tujuh tahun kemudian',
      summary: 'Pada 1981, Candra Darusman dan Fariz RM membuat sebuah lagu bersama. Pada 2018 mereka mengulanginya.',
      text: [
        'Pada 1980, [Candra Darusman](a4389610) ada di band [Chaseiro](a2476980). Ia bernyanyi dan bermain keyboard di album mereka, [Pemuda](r6725224). [Benny Likumahuwa](a2588386) tercantum sebagai pemain drum di satu lagu.',
        'Pada 1981, Candra membuat albumnya sendiri, [Indahnya Sepi](r9806146). [Tito Soemarsono](a4143687) bermain bas, dan bersama-sama mereka menulis “Kau”. Tahun itu Candra juga ada di [Panggung Perak](r9223395), album [Fariz RM](a3675544). Ia bernyanyi dan bermain piano elektrik di satu lagu, “Dunia Di Batas Senja”, dan [Erwin Gutawa](a3540903) bermain bas di lagu itu.',
        'Candra dan Erwin juga sama-sama ada di [Karimata](a5244054), dan di album [Pasti](r13324419) dari 1987.',
        'Pada 2018 terbit [Detik Waktu](r11716555), album berisi lagu-lagu Candra dengan banyak musisi lain. [Glenn Fredly](a3702042) menyanyikan “Kau”, [White Shoes And The Couples Company](a1175876) membawakan “Indahnya Sepi”, dan Erwin memimpin dua lagu dengan orkestra. Untuk “Dunia Di Batas Senja”, Candra dan Fariz kembali bersama. Kali ini pemain basnya [Barry Likumahuwa](a3069278), anak Benny.',
      ],
    },
  },
];

/** The title, summary and text of a story in a language. */
export const told = (story: Story, lang: 'en' | 'id'): Story['id'] => (lang === 'id' ? story.id : story);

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
export const keys = (story: { text: string[] }) => [
  ...new Set(
    story.text
      .flatMap(parts)
      .filter((p) => p.id)
      .map((p) => `${p.type[0]}${p.id}`),
  ),
];
