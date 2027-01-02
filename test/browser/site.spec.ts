// What a visitor does, in a real browser, on test/data. How a page looks, and Safari, are checked by hand.
import { expect, test } from '@playwright/test';
import { keys, stories } from '../../web/src/lib/stories.ts';

const SORE = 3609750,
  SARI = 1175876; // Sari: White Shoes And The Couples Company
const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && /content security policy/i.test(m.text()) && errors.push(m.text()));
});
test.afterEach(() => expect(errors, 'errors in the page').toEqual([]));

/** One of every kind of page, without the opening page. */
const PAGES = [
  `/artist/${SORE}`,
  '/release/17374660',
  '/song/anginmalam-2813313',
  `/route/${SORE}/${SARI}`,
  '/era/1970',
  '/genre/Funk%20%2F%20Soul',
  '/studio/669254',
  '/stories',
  `/story/${stories[0]!.slug}`,
  '/map',
  `/map/${SORE}`,
  '/duplicates',
  '/new',
  '/on-this-day/12-10',
  '/about',
  '/contact',
  '/how-it-was-built',
];

test('search finds an act despite a typing mistake, and Enter works before the results are there', async ({ page }) => {
  await page.goto('/');
  const box = page.getByPlaceholder('Find a band, record or person');
  await box.fill('chrisey');
  await expect(page.getByRole('option').first()).toContainText('Chrisye');
  await box.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Chrisye' })).toBeVisible();
  await expect(page).toHaveTitle(/Chrisye/);
  await box.fill('Sore');
  await box.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Sore' })).toBeVisible();
});

test('nothing on any page is drawn over the search results', async ({ page }) => {
  for (const path of [
    '/',
    '/route',
    `/route/${SORE}/${SARI}`,
    `/artist/${SORE}`,
    '/release/17374660',
    '/song/anginmalam-2813313',
    '/era/1970',
    '/genre/Jazz',
    '/new',
    '/on-this-day/12-10',
    '/stories',
    `/story/${stories[0]!.slug}`,
    '/how-it-was-built',
    '/duplicates',
    '/map',
    `/map/${SORE}`,
  ]) {
    await page.goto(path);
    await expect(page.locator('main'), path).toHaveAttribute('aria-busy', 'false');
    await page.getByPlaceholder('Find a band, record or person').fill('s');
    await expect(page.getByRole('option').nth(5), path).toBeVisible();
    const over = await page.locator('header .hits').evaluate((hits) => {
      const box = hits.getBoundingClientRect(),
        found = new Set<string>();
      for (let x = box.left + 8; x < box.right - 8; x += 12)
        for (let y = box.top + 8; y < Math.min(box.bottom, innerHeight) - 8; y += 8) {
          const top = document.elementFromPoint(x, y);
          if (top && !hits.contains(top)) found.add(top.outerHTML.slice(0, 60));
        }
      return [...found];
    });
    expect(over, path).toEqual([]);
  }
});

test('Back returns to the same place, with the filter still on', async ({ page }) => {
  await page.goto(`/artist/${SORE}`);
  const filter = page.getByRole('group', { name: 'Show only' }).getByRole('button').first();
  await filter.click();
  const total = await page.getByRole('heading', { name: /of \d+ records/ }).innerText();
  const last = page.locator('.wall li a').last();
  await last.scrollIntoViewIfNeeded();
  const place = await page.evaluate(() => scrollY);
  expect(place).toBeGreaterThan(0);
  await last.click();
  await expect(page.getByRole('heading', { name: /^On this/ })).toBeVisible();
  await page.goBack();
  await expect(filter).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: total })).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(place, -1);
});

test('a cassette turns into its record page, and Back into the cassette again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document);
    (window as any).turns = [];
    document.startViewTransition = ((change: () => Promise<void>) => {
      const turn = start(change);
      const card = () =>
        [...document.querySelectorAll<HTMLElement>('main *')].find((el) => el.style.viewTransitionName === 'card');
      void turn.updateCallbackDone.then(() => (window as any).turns.push(card()?.className));
      return turn;
    }) as typeof document.startViewTransition;
  });
  const turns = () => page.evaluate(() => (window as any).turns);
  await page.goto(`/artist/${SORE}`);
  await page.locator('.wall li a').first().click();
  await expect.poll(turns).toEqual(['front']);
  await expect(page.locator('main [style*="view-transition-name"]')).toHaveCount(0); // nothing left behind
  await page.goBack();
  await expect.poll(turns).toEqual(['front', 'tape']);
});

test('Connect finds a route between two acts', async ({ page }) => {
  await page.goto('/route');
  for (const [label, name] of [
    ['From', 'Sore'],
    ['To', 'White Shoes And The Couples Company'],
  ] as const) {
    await page.getByLabel(label, { exact: true }).fill(name);
    await page.getByRole('option', { name }).first().click();
    await expect(page.getByLabel(label, { exact: true })).toHaveValue(name); // both boxes are cleared until the address has changed
  }
  await expect(page).toHaveURL(new RegExp(`/route/${SORE}/${SARI}`));
  const stops = page.locator('.route .stop');
  await expect(stops.first()).toHaveText('Sore');
  await expect(stops.last()).toHaveText('White Shoes And The Couples Company');
  // Read as one sentence: a record can't release an act.
  await expect(page.locator('.route .how')).toHaveText(['released', 'with tabla by', 'is or was a member of']);
});

test('links from before 2027, with a #, still open their page', async ({ page }) => {
  await page.goto(`/#/artist/${SORE}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Sore' })).toBeVisible();
  await expect(page).toHaveURL(`/artist/${SORE}`);
  await page.evaluate(() => (location.hash = '#/genre/Funk%20%2F%20Soul')); // typed over the address of an open page
  await expect(page.getByRole('heading', { level: 2, name: 'Funk / Soul' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2, name: 'Sore' })).toBeVisible();
  for (const path of ['/#/explore', '/#/', '/#//example.com/x']) {
    await page.goto('about:blank');
    await page.goto(path);
    await expect(page.getByRole('link', { name: 'Read the story' }), path).toBeVisible();
  }
  await page.goto(`/artist/${SORE}?fbclid=x`);
  await expect(page).toHaveURL(`/artist/${SORE}`);
});

test('a click changes the page without loading the site again, and a new tab works', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => ((window as any).same = true));
  await page.getByRole('link', { name: 'Stories' }).first().click();
  await expect(page).toHaveURL('/stories');
  await expect(page).toHaveTitle(/Stories/);
  expect(await page.evaluate(() => (window as any).same)).toBe(true);
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page
      .getByRole('link', { name: 'Whole map' })
      .first()
      .click({ modifiers: ['ControlOrMeta'] }),
  ]);
  await expect(tab).toHaveURL('/map');
  await expect(page).toHaveURL('/stories');
});

test('the site in Indonesian stays in Indonesian, and the switch keeps the page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Bahasa Indonesia' }).click();
  await expect(page).toHaveURL('/id');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page.getByRole('link', { name: 'Bahasa Indonesia' })).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('heading', { level: 2, name: 'Ambil satu dekade' })).toBeVisible();
  // Every link leads to an Indonesian address, except the one to English.
  const strays = () =>
    page
      .locator('a[href^="/"]:not([hreflang])')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')!).filter((h) => !/^\/id(\/|$)/.test(h)));
  expect(await strays()).toEqual([]);
  const box = page.getByPlaceholder('Cari band, album, atau musisi');
  await box.fill('chrisey');
  await expect(page.getByRole('option').first()).toContainText(/musisi · \d+ rilisan/);
  await box.press('Enter');
  await expect(page).toHaveURL('/id/artist/1797393');
  await expect(page.getByRole('heading', { name: /^\d+ rilisan$/ })).toBeVisible();
  expect(await strays()).toEqual([]);
  for (const path of PAGES) {
    await page.goto(`/id${path}`);
    await expect(page.locator('main'), path).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('main h2').first(), path).toBeVisible();
    expect(await strays(), path).toEqual([]);
  }
  await page.goto('/id/artist/1797393');
  await page.getByRole('link', { name: 'English', exact: true }).click();
  await expect(page).toHaveURL('/artist/1797393');
  await expect(page.getByRole('heading', { name: /^\d+ records$/ })).toBeVisible();
  await page.goto('/id/nothing');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Itu tidak ada di atlas.');
});

test('a shared link has the title that the page itself shows, and a picture', async ({ page, request }) => {
  for (const path of [...PAGES, '/era/unknown', '/new/2026-12', '/on-this-day'].flatMap((p) => [p, `/id${p}`])) {
    const html = await (await request.get(path)).text(),
      title = html.match(/<title>([^<]*)/)![1]!;
    expect(title, path).not.toBe('Indonesian Music Atlas');
    await page.goto(path);
    await expect(page.locator('main'), path).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('main h2').first(), path).toBeVisible();
    await expect(page, path).toHaveTitle(title);
    const picture = new URL(html.match(/og:image" content="([^"]*)/)![1]!).pathname;
    expect((await request.get(picture)).headers()['content-type'], picture).toMatch(/^image/);
  }
});

test('a record leads to the studio it was recorded at, with the other records from there', async ({ page }) => {
  await page.goto('/release/7909491'); // Ports Of Lima
  await page.getByRole('link', { name: 'Pendulum Studios, Jakarta' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Pendulum Studios, Jakarta' })).toBeVisible();
  await expect(page.getByText(/records in the atlas were recorded here/)).toBeVisible();
  await page.getByRole('link', { name: /Kamar Gelap/ }).click();
  await expect(page.getByRole('link', { name: 'Pendulum Studios, Jakarta' })).toBeVisible();
});

test('search finds a studio', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox').first().fill('pendulum');
  await page.getByRole('option', { name: /Pendulum Studios, Jakarta.*studio/i }).click();
  await expect(page).toHaveURL('/studio/669254');
  await expect(page.getByRole('heading', { level: 2, name: 'Pendulum Studios, Jakarta' })).toBeVisible();
});

test('a record shows who came in with each later edition', async ({ page }) => {
  await page.goto('/release/17374660'); // Badai Pasti Berlalu
  const edition = (year: string) => page.locator('.editions ol > li').filter({ hasText: year });
  await expect(edition('1977')).toContainText('Where it starts');
  await expect(edition('1990')).toContainText('Fariz');
  await expect(edition('2024')).toContainText('Bill Skibbe');
});

test('a record leads to a song, with everyone who recorded it', async ({ page }) => {
  await page.goto('/release/17374660'); // Badai Pasti Berlalu
  await page.getByRole('link', { name: /5 acts recorded it.*Angin Malam/ }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Angin Malam' })).toBeVisible();
  await expect(page).toHaveTitle(/Angin Malam/);
  const acts = page.locator('.takes li');
  await expect(acts).toHaveCount(5);
  await expect(page.locator('.heap i')).toHaveCount(5);
  await page.getByRole('button', { name: 'Writer named, 4' }).click();
  await expect(acts).toHaveCount(4);
  await acts.first().getByRole('link').first().click();
  await expect(acts).toHaveCount(0);
  await page.goBack();
  await expect(acts).toHaveCount(4); // the filter is still on
});

for (const story of stories) {
  test(`the story "${story.title}" has every record and name it links to`, async ({ page }) => {
    await page.goto(`/story/${story.slug}`);
    await expect(page.getByRole('heading', { level: 2, name: story.title })).toBeVisible();
    const missing = 'Not in test/data? Run: node test/browser/story-data.ts';
    for (const key of keys(story))
      await expect(
        page.locator(`.tale .cover a[href="/${key[0] === 'r' ? 'release' : 'artist'}/${key.slice(1)}"]`).first(),
        `${key}. ${missing}`,
      ).toBeVisible();
    await expect(page.locator('.chart thead th')).toHaveCount(keys(story).filter((k) => k[0] === 'r').length);
    for (const row of await page.locator('.chart tbody tr').all()) await expect(row.locator('td i')).not.toHaveCount(0);
  });
}

test('a story finds a credit under another name, and says which', async ({ page }) => {
  await page.goto('/story/the-storm-that-came-back');
  const row = page.locator('.chart tbody tr').filter({ hasText: 'Chrisye' });
  await expect(row.locator('td').nth(1)).toContainText('as Christian Rahadi'); // Guruh Gipsy, 1977
  await expect(row.locator('td').nth(1)).not.toContainText('edition');
});

test('a story about a song leads to everyone who recorded it', async ({ page }) => {
  await page.goto('/story/not-a-traditional-song');
  await page.getByRole('link', { name: 'Everyone who recorded it' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Bengawan Solo' })).toBeVisible();
});

test('the contact form keeps a message that was not sent, and says when it is', async ({ page }) => {
  await page.goto('/about');
  await page.locator('main').getByRole('link', { name: 'Contact' }).first().click();
  await expect(page).toHaveTitle(/Contact/);
  const send = page.getByRole('button', { name: 'Send' }),
    message = page.getByLabel('Message');
  await page.getByLabel('Your name').fill('Ana');
  await message.fill('Halo!');
  await send.click();
  await expect(page.getByLabel('Your email')).toBeFocused(); // the browser asks for it
  await page.getByLabel('Your email').fill('ana@example.com');
  await send.click(); // the real API, which has no key here
  await expect(page.getByRole('alert')).toContainText('wasn’t sent');
  await expect(message).toHaveValue('Halo!');
  let sent: unknown;
  await page.route('**/api/contact', (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 204 });
  });
  await send.click();
  await expect(page.getByRole('heading', { name: 'It’s on its way' })).toBeFocused();
  await expect(page.locator('main')).toContainText('ana@example.com');
  expect(sent).toEqual({ name: 'Ana', email: 'ana@example.com', message: 'Halo!', subject: '' });
  await page.getByRole('button', { name: 'Write another one' }).click();
  await expect(message).toHaveValue('');
});

test('a page that fails to load says so, and Try again loads it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  await page.route(`**/api/artists/${SORE}`, (route) => route.abort());
  await page.goto(`/artist/${SORE}`);
  await expect(page.getByRole('alert')).toContainText("This side won't play");
  await page.unroute(`**/api/artists/${SORE}`);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Sore' })).toBeVisible();
});

test('a wrong address says so, and is not called a server problem', async ({ page }) => {
  for (const path of ['/era/abc', '/artist/abc', '/artist/1', '/nothing']) {
    await page.goto('about:blank');
    await page.goto(path || '/');
    await expect(page.getByRole('heading', { level: 2 }), path).toHaveText('That is not in the atlas.');
  }
});

test('the whole map is drawn, and clicking a dot opens that act', async ({ page }) => {
  await page.goto('/map');
  await expect(page.getByRole('heading', { name: /acts$/ })).toBeVisible();
  const map = page.locator('canvas');
  /** The middle of an orange dot: a pixel with only orange around it. */
  const dot = () =>
    map.evaluate((el: HTMLCanvasElement) => {
      const { data, width, height } = el.getContext('2d')!.getImageData(0, 0, el.width, el.height);
      const orange = (x: number, y: number) =>
        data[4 * (y * width + x)]! > 240 && Math.abs(data[4 * (y * width + x) + 1]! - 122) < 9;
      for (let y = 3; y < height - 3; y++)
        for (let x = 3; x < width - 3; x++)
          if (
            [
              [0, 0],
              [-2, 0],
              [2, 0],
              [0, -2],
              [0, 2],
            ].every(([u, v]) => orange(x + u!, y + v!))
          )
            return { x: (x * el.clientWidth) / width, y: (y * el.clientHeight) / height };
      return null;
    });
  await expect.poll(dot).not.toBeNull();
  await map.click({ position: (await dot())! });
  await expect(page).toHaveURL(/\/map\/\d+$/);
  await expect(page.getByRole('link', { name: /^Open / })).toBeVisible();
});

test('"How it was built" is linked where people look for it, and plays back a search', async ({ page }) => {
  const heading = page.getByRole('heading', { level: 2, name: 'How it was built' });
  for (const [path, name] of [
    ['', 'How it was built'],
    [`/route/${SORE}/${SARI}`, 'How does this search work?'],
    ['/about', 'How it was built'],
  ] as const) {
    await page.goto('about:blank');
    await page.goto(path || '/');
    await page.locator('main').getByRole('link', { name }).first().click();
    await expect(heading, path || 'opening page').toBeVisible();
  }
  await expect(page).toHaveTitle(/How it was built/);
  // With reduced motion, the search is already done.
  const told = page.locator('.told'),
    route = page.locator('.stage polyline');
  await expect(told).toContainText('Round 5');
  await expect(route).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(told).toContainText('nothing read yet');
  await expect(route).toHaveCSS('opacity', '0');
  await page.getByRole('button', { name: 'Next round' }).click();
  await expect(told).toContainText('Round 1');
  await expect(page.locator('.found:not(.off) circle')).toHaveCount(59);
});

test('the opening page leads to what is new, and Back keeps the filter there', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'See what’s new' }).click();
  await expect(page).toHaveURL('/new');
  const title = page.locator('#records'),
    all = await title.innerText();
  expect(all).toMatch(/^\d+ new records$/);
  const filter = page.getByRole('group', { name: 'Show only' }).getByRole('button').first();
  await filter.click();
  const some = `${await filter.locator('b').innerText()} of ${all}`;
  await expect(title).toHaveText(some);
  await page.locator('.every li a').first().click();
  await expect(page).toHaveURL(/release/);
  await page.goBack();
  await expect(title).toHaveText(some);
  // A heap of cassettes leads to its decade, which the filter could hide.
  await page.locator('.pile button:enabled').first().click();
  await expect(title).toHaveText(all);
  await expect(page.locator('.every h3:focus')).toBeInViewport();
  await page.goto('/new/2020-01');
  await expect(page.getByText('That is not in the atlas.')).toBeVisible();
});

test('the opening page shows what came out on the date where the visitor is, and leads to other days', async ({
  browser,
}) => {
  // 9 December at 20:00 in UTC is already 10 December in Jakarta.
  const context = await browser.newContext({ timezoneId: 'Asia/Jakarta', reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2027-12-09T20:00:00Z'));
  await page.goto('/');
  const strip = page.locator('.strip.today');
  await expect(strip).toContainText('came out on 10 December');
  await expect(strip.getByRole('link', { name: 'Katakan' })).toBeVisible();
  await strip.getByRole('link', { name: 'See the day' }).click();
  await expect(page).toHaveURL('/on-this-day');
  await expect(page.getByRole('heading', { level: 2, name: 'On this day' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Today' })).toHaveCount(0);
  await page.getByRole('link', { name: '← 9 December' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'On 9 December' })).toBeVisible();
  // The calendar starts at the month of the page, and any other month is one click away.
  await page.getByRole('button', { name: 'Pick a date' }).click();
  const calendar = page.getByRole('dialog', { name: 'Pick a date' });
  await expect(calendar.getByRole('link', { name: '9 December', exact: true })).toHaveAttribute('aria-current', 'page');
  await calendar.getByRole('button', { name: 'February' }).click();
  await expect(calendar.getByRole('link')).toHaveCount(29);
  await calendar.getByRole('link', { name: '29 February' }).click();
  await expect(page).toHaveURL('/on-this-day/02-29');
  await expect(page.getByRole('heading', { level: 2, name: 'On 29 February' })).toBeFocused();
  await expect(calendar).toHaveCount(0);
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.locator('.wall').getByRole('link', { name: 'Katakan' })).toBeVisible();
  await context.close();
});

test('on a phone, what is new and the day are one short row each', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.setFixedTime(new Date('2027-12-10T12:00:00Z')); // the test data has records of this day
  await page.goto('/');
  const strips = page.locator('.strip');
  await expect(strips).toHaveCount(2);
  for (const strip of await strips.all()) {
    expect((await strip.boundingBox())!.height).toBeLessThan(110);
    await expect(strip.getByRole('link')).toHaveCount(1);
  }
});

test('the opening page does not wait for the day, and does without it', async ({ page }) => {
  await page.route('**/api/day?*', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Pull out a decade' })).toBeVisible();
  await expect(page.locator('.strip.today')).toHaveCount(0);
});

test('"Surprise me" opens another page each time, also when its list does not load', async ({ page }) => {
  await page.goto('/about');
  const button = page.getByRole('button', { name: 'Surprise me' });
  await page.route('**/api/surprises', (route) => route.abort());
  await button.click();
  await expect(page).toHaveURL(/\/artist\/\d+$/);
  await page.unroute('**/api/surprises');
  for (let i = 0; i < 4; i++) {
    const before = page.url();
    await button.click();
    await expect(page).not.toHaveURL(before);
    await expect(page).toHaveURL(/\/(artist|release|song)\//);
    await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('main').getByText('That is not in the atlas.')).toHaveCount(0);
  }
});

test('no page scrolls sideways on a phone', async ({ page }) => {
  const pages = ['', ...PAGES].flatMap((p) => [p, `/id${p}`]);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of pages) {
      await page.goto('about:blank');
      await page.goto(path || '/');
      await expect(page.locator('main h2').first()).toBeVisible();
      await expect(page.locator('main'), path).toHaveAttribute('aria-busy', 'false');
      const [title, languages] = [page.locator('h1'), page.locator('.languages')];
      expect((await title.boundingBox())!.width, `the title beside the languages at ${width} px`).toBeLessThan(
        (await languages.boundingBox())!.x - (await title.boundingBox())!.x,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        `${path || 'opening page'} at ${width} px`,
      ).toBeLessThanOrEqual(0);
    }
  }
});

test('every page that is opened counts once, and its speed belongs to its own kind of page', async ({ page }) => {
  // Stand-ins for Vercel's two scripts, which also show that the security policy lets them in.
  const views: { route: string; path: string }[] = [];
  await page.exposeFunction('seen', (view: (typeof views)[number]) => void views.push(view));
  await page.route('**/_vercel/insights/script.js', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: `window.va = (kind, view) => kind === 'pageview' && window.seen(view); window.vaq.forEach((v) => window.va(...v))`,
    }),
  );
  await page.route('**/_vercel/speed-insights/script.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: '' }),
  );
  await page.goto(`/artist/${SORE}?utm_source=test`);
  await expect(page.getByRole('heading', { level: 2, name: 'Sore' })).toBeVisible();
  await expect.poll(() => views.length).toBe(1);
  await page.getByRole('link', { name: 'About', exact: true }).first().click();
  await expect(page).toHaveTitle(/About/);
  await page.goBack();
  await expect(page).toHaveTitle(/Sore/);
  expect(views).toEqual([
    { route: '/artist/[id]', path: `/artist/${SORE}` },
    { route: '/about', path: '/about' },
    { route: '/artist/[id]', path: `/artist/${SORE}` },
  ]);
  await expect(page.locator('script[src="/_vercel/speed-insights/script.js"]')).toHaveAttribute(
    'data-route',
    '/artist/[id]',
  );
  expect(await page.context().cookies()).toEqual([]);
});
